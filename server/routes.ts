import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { requireAuth, optionalAuth, type AuthenticatedRequest } from "./middleware/auth";
import { verifyGoogleToken, exchangeCodeForTokens, createUserSession, getGoogleOAuthUrl } from "./services/auth";
import { extractReceiptData } from "./services/openai";
import { createWeeklyWorkbook, getCurrentISOWeek, getISOWeek } from "./services/excel";
import { insertReceiptSchema } from "@shared/schema";
import cookieParser from "cookie-parser";
import yauzl from "yauzl";
import { Readable } from "stream";
import { processPDFInvoice, isPDFFile } from "./services/pdf";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB for zip files and PDFs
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

  // Auth routes
  app.get("/api/auth/google/url", (req, res) => {
    const url = getGoogleOAuthUrl();
    res.json({ url });
  });

  app.get("/api/auth/google/callback", async (req, res) => {
    try {
      const { code, error: authError } = req.query;
      
      // Check if Google sent an error
      if (authError) {
        console.error("Google auth error:", authError);
        return res.redirect(`/?error=google_${authError}`);
      }
      
      if (!code) {
        console.error("No authorization code received");
        return res.redirect('/?error=missing_code');
      }

      console.log("Exchanging code for tokens...");
      const tokens = await exchangeCodeForTokens(code as string);
      console.log("Got tokens, verifying...");
      
      const profile = await verifyGoogleToken(tokens.id_token);
      console.log("Profile verified:", profile.email);

      let user = await storage.getUserByGoogleSub(profile.sub);
      
      if (!user) {
        console.log("Creating new user for:", profile.email);
        user = await storage.createUser({
          email: profile.email,
          displayName: profile.name,
          googleSub: profile.sub,
        });
      }

      // Always create a session, even without refresh token for this flow
      const sessionId = await createUserSession(user.id, tokens.refresh_token || 'google-session');
      
      res.cookie("session_id", sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      });

      console.log("Authentication successful, redirecting to dashboard");
      // Redirect to dashboard after successful authentication
      res.redirect('/dashboard');
    } catch (error) {
      console.error("Google auth callback error:", error);
      res.redirect('/?error=auth_failed');
    }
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
      res.json({ user: req.user });
    } else {
      res.status(401).json({ error: "Not authenticated" });
    }
  });

  // Simple username/password login
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      
      // Simple hardcoded authentication
      if (username === 'TB' && password === '123456') {
        // Try to find existing user or create
        let user = await storage.getUserByEmail('tb@receipts.com');
        
        if (!user) {
          const uniqueGoogleSub = `simple-user-${Date.now()}`;
          user = await storage.createUser({
            email: 'tb@receipts.com',
            displayName: 'TB User',
            googleSub: uniqueGoogleSub
          });
        }
        
        // Create session token
        const sessionId = await createUserSession(user.id, 'simple-login-token');
        
        res.cookie("session_id", sessionId, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
        });
        
        res.json({ user: { id: user.id, email: user.email, displayName: user.displayName } });
      } else {
        res.status(401).json({ error: 'Invalid username or password' });
      }
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Login failed' });
    }
  });

  // Receipt routes - single image/PDF upload
  app.post("/api/receipts", requireAuth, upload.single('image'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "Image or PDF file required" });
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
          return res.status(500).json({ error: "Failed to process PDF invoice" });
        }
      } else {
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
    } catch (error) {
      console.error("Receipt upload error:", error);
      res.status(500).json({ error: "Failed to process receipt" });
    }
  });

  // Multiple image upload endpoint
  app.post("/api/receipts/multiple", requireAuth, upload.array('images', 20), async (req: AuthenticatedRequest, res) => {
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
