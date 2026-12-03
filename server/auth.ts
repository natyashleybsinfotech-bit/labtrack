import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Request, Response, NextFunction } from 'express';
import { queryOne, queryAll, run } from './dbHelper.js';

export interface UserSession {
  userId: number;
  fullName: string;
  username: string;
  email: string;
  role: 'Administrator' | 'Technician';
  mustChangePassword: boolean;
  expiresAt: number;
}

// In-memory active session cache backed by token
const sessions = new Map<string, UserSession>();

// In-memory failed login attempt tracker for rate limiting
interface LoginAttempt {
  count: number;
  lastAttempt: number;
}
const loginAttempts = new Map<string, LoginAttempt>();

export async function hashPassword(plainText: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainText, salt);
}

export async function verifyPassword(plainText: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plainText, hash);
}

export function createSession(user: { id: number; full_name: string; username: string; email: string; role: 'Administrator' | 'Technician'; must_change_password?: number | boolean }): string {
  const token = crypto.randomBytes(32).toString('hex');
  const sessionData: UserSession = {
    userId: user.id,
    fullName: user.full_name,
    username: user.username,
    email: user.email,
    role: user.role,
    mustChangePassword: Boolean(user.must_change_password),
    expiresAt: Date.now() + 24 * 60 * 60 * 1000 // 24 hours
  };
  sessions.set(token, sessionData);
  return token;
}

export function getSession(token: string | undefined): UserSession | null {
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return session;
}

export function destroySession(token: string | undefined): void {
  if (token) {
    sessions.delete(token);
  }
}

export function checkLoginRateLimit(identifier: string): { allowed: boolean; waitMinutes?: number } {
  const now = Date.now();
  const attempt = loginAttempts.get(identifier);
  if (!attempt) return { allowed: true };

  // Window: 5 minutes
  if (now - attempt.lastAttempt > 5 * 60 * 1000) {
    loginAttempts.delete(identifier);
    return { allowed: true };
  }

  if (attempt.count >= 5) {
    const remainingMs = 5 * 60 * 1000 - (now - attempt.lastAttempt);
    const waitMinutes = Math.ceil(remainingMs / 60000);
    return { allowed: false, waitMinutes };
  }

  return { allowed: true };
}

export function recordFailedLogin(identifier: string) {
  const now = Date.now();
  const attempt = loginAttempts.get(identifier);
  if (attempt && (now - attempt.lastAttempt < 5 * 60 * 1000)) {
    attempt.count += 1;
    attempt.lastAttempt = now;
  } else {
    loginAttempts.set(identifier, { count: 1, lastAttempt: now });
  }
}

export function resetLoginAttempts(identifier: string) {
  loginAttempts.delete(identifier);
}

// Express Middleware: Require Authenticated User
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.labtrack_session || req.headers['x-session-token'];
  const session = getSession(token as string);

  if (!session) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  // Verify account is still active in database
  const user = await queryOne('SELECT id, account_status, role, must_change_password FROM users WHERE id = ?', [session.userId]);
  if (!user || user.account_status !== 'Active') {
    destroySession(token as string);
    res.clearCookie('labtrack_session');
    return res.status(403).json({ error: 'This account has been deactivated or does not exist.' });
  }

  if (
    user.must_change_password &&
    !['/auth/me', '/auth/logout', '/auth/change-password'].includes(req.path)
  ) {
    return res.status(403).json({
      code: 'PASSWORD_CHANGE_REQUIRED',
      error: 'You must change your temporary password before continuing.'
    });
  }

  (req as any).user = session;
  next();
}

// Express Middleware: Require Administrator Role
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = (req as any).user as UserSession | undefined;
  if (!user || user.role !== 'Administrator') {
    return res.status(403).json({ error: 'Administrative privileges required for this action.' });
  }
  next();
}
