import { Request, Response, NextFunction } from "express";
import { storage } from "../storage";
// Google OAuth removed - using simple auth

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    displayName: string;
    role: string;
    passwordHash: string;
    lastLoginAt: Date | null;
    createdAt: Date;
  };
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const sessionId = req.cookies.session_id;
    
    if (!sessionId) {
      return res.status(401).json({ error: "No session found" });
    }

    const session = await storage.getSession(sessionId);
    if (!session || session.expiresAt < new Date()) {
      return res.status(401).json({ error: "Session expired" });
    }

    const user = await storage.getUser(session.userId);
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }

    req.user = user;

    next();
  } catch (error) {
    console.error("Auth middleware error:", error);
    res.status(401).json({ error: "Authentication failed" });
  }
}

export async function optionalAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const sessionId = req.cookies.session_id;
    
    if (sessionId) {
      const session = await storage.getSession(sessionId);
      if (session && session.expiresAt >= new Date()) {
        const user = await storage.getUser(session.userId);
        if (user) {
          req.user = user;
        }
      }
    }

    next();
  } catch (error) {
    console.error("Optional auth middleware error:", error);
    next();
  }
}
