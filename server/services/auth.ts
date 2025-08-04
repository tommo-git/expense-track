import { storage } from "../storage";
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import type { RegisterUser, LoginUser, User } from "@shared/schema";

// Create user session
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

// Register new user
export async function registerUser(userData: RegisterUser): Promise<User> {
  // Check if user already exists
  const existingUser = await storage.getUserByEmail(userData.email);
  if (existingUser) {
    throw new Error("User with this email already exists");
  }

  // Hash password
  const passwordHash = await bcrypt.hash(userData.password, 10);

  // Create user
  const user = await storage.createUser({
    email: userData.email,
    displayName: userData.displayName,
    passwordHash,
    role: "user",
  });

  return user;
}

// Authenticate user login
export async function authenticateUser(credentials: LoginUser): Promise<User | null> {
  const user = await storage.getUserByEmail(credentials.email);
  if (!user) {
    return null;
  }

  const isValidPassword = await bcrypt.compare(credentials.password, user.passwordHash);
  if (!isValidPassword) {
    return null;
  }

  // Update last login
  await storage.updateUserLastLogin(user.id);

  return user;
}

// Check if user is admin
export function isAdmin(user: User): boolean {
  return user.role === "admin";
}