import { users, receipts, workbooks, userSessions, type User, type InsertUser, type Receipt, type InsertReceipt, type Workbook, type InsertWorkbook, type UserSession, type InsertUserSession } from "@shared/schema";
import { db } from "./db";
import { eq, and, desc } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUserLastLogin(id: string): Promise<User | undefined>;

  // Receipts
  getReceipt(id: string): Promise<Receipt | undefined>;
  getReceiptsByUser(userId: string): Promise<Receipt[]>;
  getReceiptsByUserAndWeek(userId: string, isoWeek: string): Promise<Receipt[]>;
  createReceipt(receipt: InsertReceipt): Promise<Receipt>;
  updateReceipt(id: string, receipt: Partial<InsertReceipt>): Promise<Receipt | undefined>;
  deleteReceipt(id: string): Promise<boolean>;

  // Workbooks
  getWorkbook(id: string): Promise<Workbook | undefined>;
  getWorkbookByUserAndWeek(userId: string, isoWeek: string): Promise<Workbook | undefined>;
  createWorkbook(workbook: InsertWorkbook): Promise<Workbook>;
  updateWorkbook(id: string, workbook: Partial<InsertWorkbook>): Promise<Workbook | undefined>;

  // Sessions
  createSession(session: InsertUserSession): Promise<UserSession>;
  getSession(id: string): Promise<UserSession | undefined>;
  deleteSession(id: string): Promise<boolean>;
  deleteUserSessions(userId: string): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  }

  async updateUserLastLogin(id: string): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    try {
      const [user] = await db
        .insert(users)
        .values(insertUser)
        .returning();
      return user;
    } catch (error: any) {
      console.error('Database error creating user:', error);
      if (error.message?.includes('unique') || error.message?.includes('duplicate')) {
        throw new Error('An account with this email already exists.');
      }
      throw new Error('Failed to create user account. Please try again.');
    }
  }

  // Receipts
  async getReceipt(id: string): Promise<Receipt | undefined> {
    const [receipt] = await db.select().from(receipts).where(eq(receipts.id, id));
    return receipt || undefined;
  }

  async getReceiptsByUser(userId: string): Promise<Receipt[]> {
    try {
      return await db
        .select()
        .from(receipts)
        .where(eq(receipts.userId, userId))
        .orderBy(desc(receipts.createdAt));
    } catch (error) {
      console.error('Database error fetching user receipts:', error);
      throw new Error('Failed to load receipts. Please refresh the page.');
    }
  }

  async getReceiptsByUserAndWeek(userId: string, isoWeek: string): Promise<Receipt[]> {
    return await db
      .select()
      .from(receipts)
      .where(and(eq(receipts.userId, userId), eq(receipts.isoWeek, isoWeek)))
      .orderBy(desc(receipts.createdAt));
  }

  async createReceipt(insertReceipt: InsertReceipt): Promise<Receipt> {
    try {
      const [receipt] = await db
        .insert(receipts)
        .values(insertReceipt)
        .returning();
      return receipt;
    } catch (error) {
      console.error('Database error creating receipt:', error);
      throw new Error('Failed to save receipt to database. Please try again.');
    }
  }

  async updateReceipt(id: string, updateData: Partial<InsertReceipt>): Promise<Receipt | undefined> {
    const [receipt] = await db
      .update(receipts)
      .set(updateData)
      .where(eq(receipts.id, id))
      .returning();
    return receipt || undefined;
  }

  async deleteReceipt(id: string): Promise<boolean> {
    const result = await db.delete(receipts).where(eq(receipts.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Workbooks
  async getWorkbook(id: string): Promise<Workbook | undefined> {
    const [workbook] = await db.select().from(workbooks).where(eq(workbooks.id, id));
    return workbook || undefined;
  }

  async getWorkbookByUserAndWeek(userId: string, isoWeek: string): Promise<Workbook | undefined> {
    const [workbook] = await db
      .select()
      .from(workbooks)
      .where(and(eq(workbooks.userId, userId), eq(workbooks.isoWeek, isoWeek)));
    return workbook || undefined;
  }

  async createWorkbook(insertWorkbook: InsertWorkbook): Promise<Workbook> {
    const [workbook] = await db
      .insert(workbooks)
      .values(insertWorkbook)
      .returning();
    return workbook;
  }

  async updateWorkbook(id: string, updateData: Partial<InsertWorkbook>): Promise<Workbook | undefined> {
    const [workbook] = await db
      .update(workbooks)
      .set(updateData)
      .where(eq(workbooks.id, id))
      .returning();
    return workbook || undefined;
  }

  // Sessions
  async createSession(insertSession: InsertUserSession): Promise<UserSession> {
    const [session] = await db
      .insert(userSessions)
      .values(insertSession)
      .returning();
    return session;
  }

  async getSession(id: string): Promise<UserSession | undefined> {
    const [session] = await db.select().from(userSessions).where(eq(userSessions.id, id));
    return session || undefined;
  }

  async deleteSession(id: string): Promise<boolean> {
    const result = await db.delete(userSessions).where(eq(userSessions.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async deleteUserSessions(userId: string): Promise<boolean> {
    const result = await db.delete(userSessions).where(eq(userSessions.userId, userId));
    return (result.rowCount ?? 0) > 0;
  }
}

export const storage = new DatabaseStorage();
