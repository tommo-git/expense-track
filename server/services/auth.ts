import { storage } from "../storage";
import { randomBytes } from "crypto";

// Simple authentication service - no Google OAuth
export async function createUserSession(userId: string): Promise<string> {
  const sessionId = randomBytes(32).toString("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30); // 30 days

  await storage.createSession({
    id: sessionId,
    userId,
    refreshToken: sessionId, // Use sessionId as refresh token for simplicity
    expiresAt,
  });

  return sessionId;
}

// Simple login function for hardcoded credentials
export async function authenticateUser(username: string, password: string): Promise<string | null> {
  // Hardcoded credentials: TB / 123456
  if (username === "TB" && password === "123456") {
    // Return or create the hardcoded user ID
    const hardcodedUserId = "fb67c116-6f04-4b29-9774-508121456789"; // Fixed user ID
    return hardcodedUserId;
  }
  
  return null;
}