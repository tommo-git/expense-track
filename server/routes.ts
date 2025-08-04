import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { requireAuth, optionalAuth, type AuthenticatedRequest } from "./middleware/auth";
import { createUserSession, authenticateUser, registerUser, isAdmin } from "./services/auth";
import { extractReceiptData } from "./services/openai";
import { createWeeklyWorkbook, getCurrentISOWeek, getISOWeek } from "./services/excel";
import { insertReceiptSchema } from "@shared/schema";
import cookieParser from "cookie-parser";
import yauzl from "yauzl";
import { Readable } from "stream";
import { processPDFInvoice, isPDFFile } from "./services/pdf";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 }, // 200MB for large zip files and PDFs
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || 
        file.mimetype === 'application/zip' || 
        file.mimetype === 'application/x-zip-compressed' ||
        file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only image files, PDF invoices, and zip archives are allowed'));
    }
  }
});

// Helper function to check for duplicate receipts using simple image comparison
async function isDuplicateReceipt(newImageBuffer: Buffer, userId: string): Promise<boolean> {
  try {
    const existingReceipts = await storage.getReceiptsByUser(userId);
    const newImageBase64 = newImageBuffer.toString('base64');
    
    // Simple duplicate detection: compare first 1000 characters of base64 image data
    // This catches exact duplicates and very similar images
    const newImageSample = newImageBase64.substring(0, 1000);
    
    for (const receipt of existingReceipts) {
      if (receipt.imgUrl && receipt.imgUrl.includes('base64,')) {
        const existingImageData = receipt.imgUrl.split('base64,')[1];
        const existingSample = existingImageData.substring(0, 1000);
        
        // Calculate similarity (simple character match percentage)
        let matches = 0;
        const minLength = Math.min(newImageSample.length, existingSample.length);
        for (let i = 0; i < minLength; i++) {
          if (newImageSample[i] === existingSample[i]) matches++;
        }
        const similarity = matches / minLength;
        
        // Consider it a duplicate if 95% similar
        if (similarity > 0.95) {
          return true;
        }
      }
    }
    return false;
  } catch (error) {
    console.error('Error checking for duplicates:', error);
    return false;
  }
}

// Helper function to remove existing duplicates, keeping the first processed one
async function removeDuplicateReceipts(userId: string): Promise<number> {
  try {
    const receipts = await storage.getReceiptsByUser(userId);
    const duplicatesToDelete: string[] = [];
    const processedImages: string[] = [];
    
    // Sort by creation date to keep the first processed
    receipts.sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());
    
    for (const receipt of receipts) {
      if (receipt.imgUrl && receipt.imgUrl.includes('base64,')) {
        const imageData = receipt.imgUrl.split('base64,')[1];
        const imageSample = imageData.substring(0, 1000);
        
        let isDuplicate = false;
        for (const processedSample of processedImages) {
          let matches = 0;
          const minLength = Math.min(imageSample.length, processedSample.length);
          for (let i = 0; i < minLength; i++) {
            if (imageSample[i] === processedSample[i]) matches++;
          }
          const similarity = matches / minLength;
          
          if (similarity > 0.95) {
            isDuplicate = true;
            break;
          }
        }
        
        if (isDuplicate) {
          duplicatesToDelete.push(receipt.id);
        } else {
          processedImages.push(imageSample);
        }
      }
    }
    
    // Delete duplicates
    for (const receiptId of duplicatesToDelete) {
      await storage.deleteReceipt(receiptId);
    }
    
    return duplicatesToDelete.length;
  } catch (error) {
    console.error('Error removing duplicates:', error);
    return 0;
  }
}

// Helper function to extract images from zip buffer
async function extractImagesFromZip(zipBuffer: Buffer): Promise<Array<{filename: string, buffer: Buffer, mimetype: string}>> {
  return new Promise((resolve, reject) => {
    const images: Array<{filename: string, buffer: Buffer, mimetype: string}> = [];
    
    yauzl.fromBuffer(zipBuffer, { lazyEntries: true }, (err, zipfile) => {
      if (err) return reject(err);
      
      zipfile.readEntry();
      
      zipfile.on("entry", (entry) => {
        const filename = entry.fileName.toLowerCase();
        
        // Check if it's an image file
        if (filename.match(/\.(jpg|jpeg|png|gif|webp)$/i)) {
          zipfile.openReadStream(entry, (err, readStream) => {
            if (err) return reject(err);
            
            const chunks: Buffer[] = [];
            readStream.on("data", (chunk) => chunks.push(chunk));
            readStream.on("end", () => {
              const buffer = Buffer.concat(chunks);
              let mimetype = 'image/jpeg';
              
              if (filename.endsWith('.png')) mimetype = 'image/png';
              else if (filename.endsWith('.gif')) mimetype = 'image/gif';
              else if (filename.endsWith('.webp')) mimetype = 'image/webp';
              
              images.push({ filename: entry.fileName, buffer, mimetype });
              zipfile.readEntry();
            });
          });
        } else {
          zipfile.readEntry();
        }
      });
      
      zipfile.on("end", () => {
        resolve(images);
      });
    });
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  app.use(cookieParser());

  // Simple username/password authentication routes
  
  // Explicitly block any Google OAuth routes that might be cached or requested
  app.get("/api/auth/google/url", (req, res) => {
    res.status(404).json({ error: "Google OAuth has been removed. Use simple login." });
  });
  
  app.get("/api/auth/google/callback", (req, res) => {
    res.status(404).json({ error: "Google OAuth has been removed. Use simple login." });
  });
  
  app.post("/api/auth/test-login", (req, res) => {
    res.status(404).json({ error: "Test login endpoints removed. Use /api/auth/login." });
  });

  app.post("/api/auth/signout", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const sessionId = req.cookies.session_id;
      if (sessionId) {
        await storage.deleteSession(sessionId);
      }
      
      res.clearCookie("session_id");
      res.json({ success: true });
    } catch (error) {
      console.error("Signout error:", error);
      res.status(500).json({ error: "Signout failed" });
    }
  });

  app.get("/api/auth/me", optionalAuth, (req: AuthenticatedRequest, res) => {
    if (req.user) {
      // Ensure we return all user fields including role
      res.json({ 
        user: {
          id: req.user.id,
          email: req.user.email,
          displayName: req.user.displayName,
          role: req.user.role
        }
      });
    } else {
      res.status(401).json({ error: "Not authenticated" });
    }
  });

  // User registration
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, displayName, password } = req.body;
      
      // Validate input
      if (!email || !displayName || !password) {
        return res.status(400).json({ error: "All fields are required" });
      }
      
      if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
      }
      
      const user = await registerUser({ email, displayName, password });
      const sessionId = await createUserSession(user.id);
      
      res.cookie("session_id", sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      });
      
      res.json({ 
        user: user
      });
    } catch (error) {
      console.error('Registration error:', error);
      if (error instanceof Error && error.message.includes("already exists")) {
        res.status(409).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Registration failed' });
      }
    }
  });

  // User login
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      
      const user = await authenticateUser({ email, password });
      
      if (user) {
        const sessionId = await createUserSession(user.id);
        
        res.cookie("session_id", sessionId, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
        });
        
        res.json({ 
          user: user
        });
      } else {
        res.status(401).json({ error: 'Invalid email or password' });
      }
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Login failed' });
    }
  });

  // Admin routes
  app.get("/api/admin/users", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      if (!isAdmin(req.user!)) {
        return res.status(403).json({ error: "Admin access required" });
      }
      
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      console.error('Get users error:', error);
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  });

  app.get("/api/admin/receipts", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      if (!isAdmin(req.user!)) {
        return res.status(403).json({ error: "Admin access required" });
      }
      
      // Get all receipts across all users
      const users = await storage.getAllUsers();
      let allReceipts = [];
      
      for (const user of users) {
        const userReceipts = await storage.getReceiptsByUser(user.id);
        const receiptsWithUser = userReceipts.map(receipt => ({
          ...receipt,
          user: { email: user.email, displayName: user.displayName }
        }));
        allReceipts.push(...receiptsWithUser);
      }
      
      // Sort by creation date
      allReceipts.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      
      res.json(allReceipts);
    } catch (error) {
      console.error('Get admin receipts error:', error);
      res.status(500).json({ error: 'Failed to fetch receipts' });
    }
  });

  // Receipt routes - single image/PDF upload
  app.post("/api/receipts", requireAuth, upload.single('image'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "Please select an image or PDF file to upload." });
      }

      // Validate file size (200MB limit)
      if (req.file.size > 200 * 1024 * 1024) {
        return res.status(400).json({ error: "File size too large. Please choose a file smaller than 200MB." });
      }

      // Validate file type
      if (!req.file.mimetype.startsWith('image/') && req.file.mimetype !== 'application/pdf') {
        return res.status(400).json({ error: "Only image files (PNG, JPG, WEBP) and PDF documents are supported." });
      }

      const userId = req.user!.id;
      const currentDate = new Date();
      const isoWeek = getISOWeek(currentDate);
      
      // Handle PDF files
      if (isPDFFile(req.file.mimetype)) {
        try {
          const pdfResult = await processPDFInvoice(req.file.buffer);
          
          if (pdfResult.images.length > 0) {
            // Use the first page image for OCR
            const firstPageImage = pdfResult.images[0].toString('base64');
            
            let receipt = await storage.createReceipt({
              userId,
              isoWeek,
              imgUrl: `data:image/png;base64,${firstPageImage}`,
              merchant: "Processing PDF Invoice...",
              date: currentDate.toISOString().split('T')[0],
              time: currentDate.toTimeString().split(' ')[0].substring(0, 5),
              net: "0",
              vat: "0",
              gross: "0",
              currency: "GBP",
              category: "other",
              status: "processing",
            });

            res.json(receipt);

            // Process OCR in background
            try {
              const receiptData = await extractReceiptData(firstPageImage);
              
              const updatedReceipt = await storage.updateReceipt(receipt.id, {
                merchant: receiptData.merchant,
                date: receiptData.date,
                time: receiptData.time,
                net: receiptData.net.toString(),
                vat: receiptData.vat.toString(),
                gross: receiptData.gross.toString(),
                currency: receiptData.currency,
                category: receiptData.category,
                status: receiptData.confidence >= 0.8 ? "processed" : "failed",
              });
              if (updatedReceipt) {
                receipt = updatedReceipt;
              }

              // Update workbook
              const receipts = await storage.getReceiptsByUserAndWeek(userId, isoWeek);
              await createWeeklyWorkbook(userId, isoWeek, receipts);
            } catch (error) {
              console.error("PDF OCR processing error:", error);
              await storage.updateReceipt(receipt.id, { status: "failed" });
            }
          } else {
            return res.status(400).json({ error: "Failed to process PDF - could not convert to image" });
          }
        } catch (error) {
          console.error("PDF processing error:", error);
          return res.status(500).json({ error: "Unable to process PDF file. Please ensure it's a valid PDF document or try uploading an image instead." });
        }
      } else {
        // Check for duplicates first
        if (await isDuplicateReceipt(req.file.buffer, userId)) {
          return res.status(409).json({ error: "This receipt appears to be a duplicate of one you've already uploaded." });
        }
        
        // Handle regular image files
        const base64Image = req.file.buffer.toString('base64');

        let receipt = await storage.createReceipt({
          userId,
          isoWeek,
          imgUrl: `data:${req.file.mimetype};base64,${base64Image}`,
          merchant: "Processing...",
          date: currentDate.toISOString().split('T')[0],
          time: currentDate.toTimeString().split(' ')[0].substring(0, 5),
          net: "0",
          vat: "0",
          gross: "0",
          currency: "GBP",
          category: "other",
          status: "processing",
        });

        res.json(receipt);

        // Process OCR in background
        try {
          const receiptData = await extractReceiptData(base64Image);
          
          const updatedReceipt = await storage.updateReceipt(receipt.id, {
            merchant: receiptData.merchant,
            date: receiptData.date,
            time: receiptData.time,
            net: receiptData.net.toString(),
            vat: receiptData.vat.toString(),
            gross: receiptData.gross.toString(),
            currency: receiptData.currency,
            category: receiptData.category,
            status: receiptData.confidence >= 0.8 ? "processed" : "failed",
          });
          if (updatedReceipt) {
            receipt = updatedReceipt;
          }

          // Update workbook
          const receipts = await storage.getReceiptsByUserAndWeek(userId, isoWeek);
          await createWeeklyWorkbook(userId, isoWeek, receipts);
        } catch (error) {
          console.error("OCR processing error:", error);
          await storage.updateReceipt(receipt.id, { status: "failed" });
        }
      }
    } catch (error: any) {
      console.error("Receipt upload error:", error);
      
      // Provide specific error messages based on error type
      if (error.message?.includes('OpenAI') || error.message?.includes('API')) {
        res.status(500).json({ error: "Our receipt processing service is temporarily unavailable. Please try again later." });
      } else if (error.message?.includes('database') || error.message?.includes('connection')) {
        res.status(500).json({ error: "Database connection issue. Please try again in a moment." });
      } else {
        res.status(500).json({ error: "Failed to process receipt. Please check your file and try again." });
      }
    }
  });

  // Multiple image upload endpoint
  app.post("/api/receipts/multiple", requireAuth, upload.array('images', 50), async (req: AuthenticatedRequest, res) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ error: "At least one image file required" });
      }

      const userId = req.user!.id;
      const currentDate = new Date();
      const isoWeek = getISOWeek(currentDate);
      const receipts = [];

      // Process each uploaded file (images or PDFs)
      for (const file of files) {
        // Check for duplicates first
        if (await isDuplicateReceipt(file.buffer, userId)) {
          console.log(`Skipping duplicate file: ${file.originalname}`);
          continue;
        }
        
        if (isPDFFile(file.mimetype)) {
          // Handle PDF files
          try {
            const pdfResult = await processPDFInvoice(file.buffer);
            
            if (pdfResult.images.length > 0) {
              const firstPageImage = pdfResult.images[0].toString('base64');
              
              const receipt = await storage.createReceipt({
                userId,
                isoWeek,
                imgUrl: `data:image/png;base64,${firstPageImage}`,
                merchant: "Processing PDF Invoice...",
                date: currentDate.toISOString().split('T')[0],
                time: currentDate.toTimeString().split(' ')[0].substring(0, 5),
                net: "0",
                vat: "0",
                gross: "0",
                currency: "GBP",
                category: "other",
                status: "processing",
              });
              
              receipts.push(receipt);

              // Process OCR in background
              setTimeout(async () => {
                try {
                  const receiptData = await extractReceiptData(firstPageImage);
                  await storage.updateReceipt(receipt.id, {
                    merchant: receiptData.merchant,
                    date: receiptData.date,
                    time: receiptData.time,
                    net: receiptData.net.toString(),
                    vat: receiptData.vat.toString(),
                    gross: receiptData.gross.toString(),
                    currency: receiptData.currency,
                    category: receiptData.category,
                    status: receiptData.confidence >= 0.8 ? "processed" : "failed",
                  });
                } catch (error) {
                  console.error("PDF OCR processing error:", error);
                  await storage.updateReceipt(receipt.id, { status: "failed" });
                }
              }, 100);
            }
          } catch (error) {
            console.error("PDF processing error:", error);
            // Skip this PDF and continue with others
          }
        } else {
          // Handle regular image files
          const base64Image = file.buffer.toString('base64');
          
          const receipt = await storage.createReceipt({
            userId,
            isoWeek,
            imgUrl: `data:${file.mimetype};base64,${base64Image}`,
            merchant: "Processing...",
            date: currentDate.toISOString().split('T')[0],
            time: currentDate.toTimeString().split(' ')[0].substring(0, 5),
            net: "0",
            vat: "0",
            gross: "0",
            currency: "GBP",
            category: "other",
            status: "processing",
          });

          receipts.push(receipt);

          // Process OCR in background
          setImmediate(async () => {
            try {
              const receiptData = await extractReceiptData(base64Image);
              
              await storage.updateReceipt(receipt.id, {
                merchant: receiptData.merchant,
                date: receiptData.date,
                time: receiptData.time,
                net: receiptData.net.toString(),
                vat: receiptData.vat.toString(),
                gross: receiptData.gross.toString(),
                currency: receiptData.currency,
                category: receiptData.category,
                status: receiptData.confidence >= 0.8 ? "processed" : "failed",
              });
            } catch (error) {
              console.error("OCR processing error:", error);
              await storage.updateReceipt(receipt.id, { status: "failed" });
            }
          });
        }
      }

      // Update workbook after processing all receipts
      setImmediate(async () => {
        try {
          const receipts = await storage.getReceiptsByUserAndWeek(userId, isoWeek);
          await createWeeklyWorkbook(userId, isoWeek, receipts);
        } catch (error) {
          console.error("Workbook update error:", error);
        }
      });

      res.json({ 
        message: `${receipts.length} receipts uploaded successfully`,
        receipts: receipts
      });
    } catch (error) {
      console.error("Multiple receipt upload error:", error);
      res.status(500).json({ error: "Failed to process receipts" });
    }
  });

  // Zip file upload endpoint
  app.post("/api/receipts/zip", requireAuth, upload.single('zipfile'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "Zip file required" });
      }

      const userId = req.user!.id;
      const currentDate = new Date();
      const isoWeek = getISOWeek(currentDate);

      // Extract images from zip
      const images = await extractImagesFromZip(req.file.buffer);
      
      if (images.length === 0) {
        return res.status(400).json({ error: "No valid images found in zip file" });
      }

      const receipts = [];

      // Process each extracted image
      for (const image of images) {
        // Check for duplicates first
        if (await isDuplicateReceipt(image.buffer, userId)) {
          console.log(`Skipping duplicate image: ${image.filename}`);
          continue;
        }
        
        const base64Image = image.buffer.toString('base64');
        
        const receipt = await storage.createReceipt({
          userId,
          isoWeek,
          imgUrl: `data:${image.mimetype};base64,${base64Image}`,
          merchant: "Processing...",
          date: currentDate.toISOString().split('T')[0],
          time: currentDate.toTimeString().split(' ')[0].substring(0, 5),
          net: "0",
          vat: "0",
          gross: "0",
          currency: "GBP",
          category: "other",
          status: "processing",
        });

        receipts.push(receipt);

        // Process OCR in background
        setImmediate(async () => {
          try {
            const receiptData = await extractReceiptData(base64Image);
            
            await storage.updateReceipt(receipt.id, {
              merchant: receiptData.merchant,
              date: receiptData.date,
              time: receiptData.time,
              net: receiptData.net.toString(),
              vat: receiptData.vat.toString(),
              gross: receiptData.gross.toString(),
              currency: receiptData.currency,
              category: receiptData.category,
              status: receiptData.confidence >= 0.8 ? "processed" : "failed",
            });
          } catch (error) {
            console.error("OCR processing error:", error);
            await storage.updateReceipt(receipt.id, { status: "failed" });
          }
        });
      }

      // Update workbook after processing all receipts
      setImmediate(async () => {
        try {
          const receipts = await storage.getReceiptsByUserAndWeek(userId, isoWeek);
          await createWeeklyWorkbook(userId, isoWeek, receipts);
        } catch (error) {
          console.error("Workbook update error:", error);
        }
      });

      res.json({ 
        message: `${receipts.length} receipts extracted from zip and uploaded successfully`,
        receipts: receipts,
        extractedFiles: images.map(img => img.filename)
      });
    } catch (error) {
      console.error("Zip upload error:", error);
      res.status(500).json({ error: "Failed to process zip file" });
    }
  });

  app.get("/api/receipts", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const { week } = req.query;

      let receipts;
      if (week === "current") {
        receipts = await storage.getReceiptsByUserAndWeek(userId, getCurrentISOWeek());
      } else if (week && typeof week === "string") {
        receipts = await storage.getReceiptsByUserAndWeek(userId, week);
      } else {
        receipts = await storage.getReceiptsByUser(userId);
      }

      res.json(receipts);
    } catch (error) {
      console.error("Get receipts error:", error);
      res.status(500).json({ error: "Failed to fetch receipts" });
    }
  });

  app.get("/api/receipts/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const receipt = await storage.getReceipt(req.params.id);
      
      if (!receipt || receipt.userId !== req.user!.id) {
        return res.status(404).json({ error: "Receipt not found" });
      }

      res.json(receipt);
    } catch (error) {
      console.error("Get receipt error:", error);
      res.status(500).json({ error: "Failed to fetch receipt" });
    }
  });

  app.patch("/api/receipts/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const receipt = await storage.getReceipt(req.params.id);
      
      if (!receipt || receipt.userId !== req.user!.id) {
        return res.status(404).json({ error: "Receipt not found" });
      }

      const updateData = insertReceiptSchema.partial().parse(req.body);
      const updatedReceipt = await storage.updateReceipt(req.params.id, updateData);

      if (updatedReceipt) {
        // Update workbook if amounts changed
        await updateWorkbook(req.user!.id, updatedReceipt.isoWeek);
      }

      res.json(updatedReceipt);
    } catch (error) {
      console.error("Update receipt error:", error);
      res.status(500).json({ error: "Failed to update receipt" });
    }
  });

  app.delete("/api/receipts/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const receipt = await storage.getReceipt(req.params.id);
      
      if (!receipt || receipt.userId !== req.user!.id) {
        return res.status(404).json({ error: "Receipt not found" });
      }

      const deleted = await storage.deleteReceipt(req.params.id);
      
      if (deleted) {
        // Update workbook
        await updateWorkbook(req.user!.id, receipt.isoWeek);
      }

      res.json({ success: deleted });
    } catch (error) {
      console.error("Delete receipt error:", error);
      res.status(500).json({ error: "Failed to delete receipt" });
    }
  });

  // Week and workbook routes
  app.get("/api/weeks/:isoWeek", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const { isoWeek } = req.params;

      const receipts = await storage.getReceiptsByUserAndWeek(userId, isoWeek);
      const workbook = await storage.getWorkbookByUserAndWeek(userId, isoWeek);

      const totalNet = receipts.reduce((sum, r) => sum + parseFloat(r.net), 0);
      const totalVat = receipts.reduce((sum, r) => sum + parseFloat(r.vat), 0);
      const totalGross = receipts.reduce((sum, r) => sum + parseFloat(r.gross), 0);

      const categoryTotals = receipts.reduce((acc, r) => {
        acc[r.category] = (acc[r.category] || 0) + parseFloat(r.gross);
        return acc;
      }, {} as Record<string, number>);

      res.json({
        isoWeek,
        receipts,
        workbook,
        summary: {
          totalNet,
          totalVat,
          totalGross,
          count: receipts.length,
          categoryTotals,
        },
      });
    } catch (error) {
      console.error("Get week error:", error);
      res.status(500).json({ error: "Failed to fetch week data" });
    }
  });

  app.get("/api/workbooks/:isoWeek/download", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const { isoWeek } = req.params;

      const workbook = await storage.getWorkbookByUserAndWeek(userId, isoWeek);
      
      if (!workbook) {
        return res.status(404).json({ error: "Workbook not found" });
      }

      // For now, regenerate the workbook on download
      const receipts = await storage.getReceiptsByUserAndWeek(userId, isoWeek);
      const buffer = await createWeeklyWorkbook(userId, isoWeek, receipts);

      res.set({
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="receipts-${isoWeek}.xlsx"`,
      });

      res.send(buffer);
    } catch (error) {
      console.error("Download workbook error:", error);
      res.status(500).json({ error: "Failed to download workbook" });
    }
  });

  // Batch delete receipts endpoint
  app.post("/api/receipts/batch-delete", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { receiptIds } = req.body;
      
      if (!Array.isArray(receiptIds) || receiptIds.length === 0) {
        return res.status(400).json({ error: "Receipt IDs array required" });
      }

      const userId = req.user!.id;
      const deletedCount = [];
      const weeksToUpdate = new Set<string>();

      // Delete each receipt and track weeks that need workbook updates
      for (const receiptId of receiptIds) {
        const receipt = await storage.getReceipt(receiptId);
        
        if (receipt && receipt.userId === userId) {
          const deleted = await storage.deleteReceipt(receiptId);
          if (deleted) {
            deletedCount.push(receiptId);
            weeksToUpdate.add(receipt.isoWeek);
          }
        }
      }

      // Update workbooks for affected weeks
      for (const isoWeek of Array.from(weeksToUpdate)) {
        await updateWorkbook(userId, isoWeek);
      }

      res.json({ 
        success: true, 
        deletedCount: deletedCount.length,
        deletedIds: deletedCount
      });
    } catch (error) {
      console.error("Batch delete error:", error);
      res.status(500).json({ error: "Failed to delete receipts" });
    }
  });

  // Remove duplicate receipts endpoint
  app.post("/api/receipts/remove-duplicates", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const deletedCount = await removeDuplicateReceipts(userId);
      
      // Update workbooks for all weeks since duplicates could be anywhere
      const allReceipts = await storage.getReceiptsByUser(userId);
      const weeks = Array.from(new Set(allReceipts.map(r => r.isoWeek)));
      
      for (const isoWeek of weeks) {
        await updateWorkbook(userId, isoWeek);
      }

      res.json({ 
        success: true, 
        duplicatesRemoved: deletedCount,
        message: `Removed ${deletedCount} duplicate receipts, keeping the first processed versions`
      });
    } catch (error) {
      console.error("Remove duplicates error:", error);
      res.status(500).json({ error: "Failed to remove duplicate receipts" });
    }
  });

  // Get list of available weeks for user
  app.get("/api/weeks/list", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const receipts = await storage.getReceiptsByUser(userId);
      
      // Extract unique weeks and sort them
      const weeks = Array.from(new Set(receipts.map(r => r.isoWeek)))
        .sort((a, b) => b.localeCompare(a)); // Most recent first
      
      res.json(weeks);
    } catch (error) {
      console.error("Get weeks list error:", error);
      res.status(500).json({ error: "Failed to fetch weeks list" });
    }
  });

  // Statistics endpoint
  app.get("/api/stats", requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const { range = 'month' } = req.query;
      
      // Calculate date range based on parameter
      const now = new Date();
      let startDate = new Date();
      
      switch (range) {
        case 'week':
          startDate.setDate(now.getDate() - 7);
          break;
        case 'month':
          startDate.setMonth(now.getMonth() - 1);
          break;
        case 'quarter':
          startDate.setMonth(now.getMonth() - 3);
          break;
        case 'year':
          startDate.setFullYear(now.getFullYear() - 1);
          break;
        default:
          startDate.setMonth(now.getMonth() - 1);
      }
      
      // Get all receipts for user
      const allReceipts = await storage.getReceiptsByUser(userId);
      
      // Filter receipts by date range
      const receipts = allReceipts.filter(receipt => {
        const receiptDate = new Date(receipt.date);
        return receiptDate >= startDate && receiptDate <= now;
      });
      
      // Calculate statistics
      const totalSpent = receipts.reduce((sum, r) => sum + parseFloat(r.gross), 0);
      const totalReceipts = receipts.length;
      const averageSpent = totalReceipts > 0 ? totalSpent / totalReceipts : 0;
      
      // Category breakdown
      const categoryBreakdown = receipts.reduce((acc, r) => {
        acc[r.category] = (acc[r.category] || 0) + parseFloat(r.gross);
        return acc;
      }, {} as Record<string, number>);
      
      // Weekly data for trends
      const weeklyData: { week: string; total: number; count: number }[] = [];
      const weekTotals = receipts.reduce((acc, r) => {
        const week = r.isoWeek;
        if (!acc[week]) {
          acc[week] = { total: 0, count: 0 };
        }
        acc[week].total += parseFloat(r.gross);
        acc[week].count += 1;
        return acc;
      }, {} as Record<string, { total: number; count: number }>);
      
      Object.entries(weekTotals)
        .sort(([a], [b]) => b.localeCompare(a)) // Most recent first
        .slice(0, 8) // Last 8 weeks
        .forEach(([week, data]) => {
          weeklyData.push({
            week: week.split('-W')[1], // Just the week number
            total: data.total,
            count: data.count
          });
        });
      
      res.json({
        totalSpent,
        totalReceipts,
        averageSpent,
        categoryBreakdown,
        weeklyData
      });
    } catch (error) {
      console.error("Get stats error:", error);
      res.status(500).json({ error: "Failed to fetch statistics" });
    }
  });

  // Helper function to update workbook
  async function updateWorkbook(userId: string, isoWeek: string) {
    try {
      const receipts = await storage.getReceiptsByUserAndWeek(userId, isoWeek);
      const buffer = await createWeeklyWorkbook(userId, isoWeek, receipts);
      const fileUrl = `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${buffer.toString('base64')}`;

      const existingWorkbook = await storage.getWorkbookByUserAndWeek(userId, isoWeek);
      
      if (existingWorkbook) {
        await storage.updateWorkbook(existingWorkbook.id, { fileUrl });
      } else {
        await storage.createWorkbook({
          userId,
          isoWeek,
          fileUrl,
        });
      }
    } catch (error) {
      console.error("Update workbook error:", error);
    }
  }

  const httpServer = createServer(app);
  return httpServer;
}
