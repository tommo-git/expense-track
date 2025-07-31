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

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

export async function registerRoutes(app: Express): Promise<Server> {
  app.use(cookieParser());

  // Auth routes
  app.get("/api/auth/google/url", (req, res) => {
    const url = getGoogleOAuthUrl();
    res.json({ url });
  });

  app.post("/api/auth/google/callback", async (req, res) => {
    try {
      const { code } = req.body;
      
      if (!code) {
        return res.status(400).json({ error: "Authorization code required" });
      }

      const tokens = await exchangeCodeForTokens(code);
      const profile = await verifyGoogleToken(tokens.id_token);

      let user = await storage.getUserByGoogleSub(profile.sub);
      
      if (!user) {
        user = await storage.createUser({
          email: profile.email,
          displayName: profile.name,
          googleSub: profile.sub,
        });
      }

      if (tokens.refresh_token) {
        const sessionId = await createUserSession(user.id, tokens.refresh_token);
        
        res.cookie("session_id", sessionId, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
        });
      }

      res.json({ user: { id: user.id, email: user.email, displayName: user.displayName } });
    } catch (error) {
      console.error("Google auth callback error:", error);
      res.status(400).json({ error: "Authentication failed" });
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

  // Test login for development
  app.post("/api/auth/test-login", async (req, res) => {
    try {
      const { email, name } = req.body;
      
      // Try to find existing user first
      let user = await storage.getUserByEmail(email);
      
      if (!user) {
        // Create test user if doesn't exist with unique Google Sub
        const uniqueGoogleSub = `test-user-${Date.now()}-${Math.random().toString(36).substring(7)}`;
        user = await storage.createUser({
          email,
          displayName: name,
          googleSub: uniqueGoogleSub
        });
      }
      
      // Create session token
      const sessionId = await createUserSession(user.id, 'test-refresh-token');
      
      res.cookie("session_id", sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      });
      
      res.json({ user: { id: user.id, email: user.email, displayName: user.displayName } });
    } catch (error) {
      console.error('Test login error:', error);
      res.status(500).json({ error: 'Test login failed' });
    }
  });

  // Receipt routes
  app.post("/api/receipts", requireAuth, upload.single('image'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "Image file required" });
      }

      const userId = req.user!.id;
      const base64Image = req.file.buffer.toString('base64');

      // Create receipt with processing status
      const currentDate = new Date();
      const isoWeek = getISOWeek(currentDate);
      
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
        await updateWorkbook(userId, isoWeek);
      } catch (error) {
        console.error("OCR processing error:", error);
        await storage.updateReceipt(receipt.id, { status: "failed" });
      }
    } catch (error) {
      console.error("Receipt upload error:", error);
      res.status(500).json({ error: "Failed to process receipt" });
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
      const buffer = await createWeeklyWorkbook(receipts, isoWeek);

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
      const buffer = await createWeeklyWorkbook(receipts, isoWeek);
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
