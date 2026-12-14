import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';

function safeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token =
    String(req.headers['x-admin-token'] || '') ||
    String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');

  if (!token || !safeEquals(token, env.ADMIN_ACCESS_TOKEN)) {
    res.status(401).json({
      error: 'ไม่ได้รับอนุญาต: ต้องใช้สิทธิ์เจ้าของเว็บไซต์ (Invalid Admin Access Token)',
    });
    return;
  }
  next();
}

export function requireOpenBotOrAdminAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const openbotKey = String(req.headers['x-openbot-key'] || '');
  const adminToken =
    String(req.headers['x-admin-token'] || '') ||
    String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');

  const isOpenBot = Boolean(openbotKey && safeEquals(openbotKey, env.OPENBOT_API_KEY));
  const isAdmin = Boolean(adminToken && safeEquals(adminToken, env.ADMIN_ACCESS_TOKEN));

  if (!isOpenBot && !isAdmin) {
    res.status(401).json({
      error: 'ไม่ได้รับอนุญาต: ต้องระบุ OpenBot API Key หรือ Admin Token ที่ถูกต้อง',
    });
    return;
  }
  next();
}
