import { OAuth2Client } from "google-auth-library";
import { storage } from "../storage";
import { randomBytes } from "crypto";

// Force the correct redirect URI format for Replit
const redirectUri = process.env.GOOGLE_REDIRECT_URI || 
  (process.env.REPLIT_DEV_DOMAIN 
    ? `https://${process.env.REPLIT_DEV_DOMAIN}/api/auth/google/callback`
    : 'http://localhost:5000/api/auth/google/callback');

const client = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  redirectUri
);

export interface GoogleTokens {
  access_token: string;
  refresh_token?: string;
  id_token: string;
}

export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}

export async function verifyGoogleToken(idToken: string): Promise<GoogleProfile> {
  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    if (!payload) {
      throw new Error("Invalid token payload");
    }

    return {
      sub: payload.sub,
      email: payload.email!,
      name: payload.name!,
      picture: payload.picture,
    };
  } catch (error) {
    throw new Error("Invalid Google token: " + (error as Error).message);
  }
}

export async function exchangeCodeForTokens(code: string): Promise<GoogleTokens> {
  try {
    const { tokens } = await client.getToken(code);
    
    if (!tokens.access_token || !tokens.id_token) {
      throw new Error("Invalid token response from Google");
    }

    return {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token || undefined,
      id_token: tokens.id_token,
    };
  } catch (error) {
    throw new Error("Failed to exchange code for tokens: " + (error as Error).message);
  }
}

export async function refreshGoogleToken(refreshToken: string): Promise<string> {
  try {
    client.setCredentials({ refresh_token: refreshToken });
    const { credentials } = await client.refreshAccessToken();
    
    if (!credentials.access_token) {
      throw new Error("Failed to refresh token");
    }

    return credentials.access_token;
  } catch (error) {
    throw new Error("Failed to refresh token: " + (error as Error).message);
  }
}

export async function createUserSession(userId: string, refreshToken: string): Promise<string> {
  const sessionId = randomBytes(32).toString("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30); // 30 days

  await storage.createSession({
    id: sessionId,
    userId,
    refreshToken,
    expiresAt,
  });

  return sessionId;
}

export function getGoogleOAuthUrl(): string {
  console.log("OAuth redirect URI:", redirectUri);
  
  return client.generateAuthUrl({
    access_type: "offline",
    scope: ["profile", "email"],
    prompt: "consent",
  });
}
