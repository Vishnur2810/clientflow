import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { prisma } from './prisma';
import { AppError } from './errors';

declare global {
  namespace Express {
    interface Request {
      user: { id: string; name: string; email: string; role: Role };
    }
  }
}

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value) throw new Error('JWT_SECRET is not set');
  return value;
}

export const signToken = (userId: string) => jwt.sign({ sub: userId }, secret(), { expiresIn: '7d' });

/** Checks the token, then reads the user again so a disabled account loses access at once. */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  let userId: unknown;
  try {
    userId = jwt.verify(token ?? '', secret(), { algorithms: ['HS256'] }).sub;
  } catch {
    throw new AppError(401, 'Please sign in to continue.');
  }
  const user = await prisma.user.findUnique({ where: { id: String(userId) } });
  if (!user?.isActive) throw new AppError(401, 'Please sign in to continue.');
  req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  next();
}

export function adminOnly(req: Request, _res: Response, next: NextFunction) {
  if (req.user.role !== 'ADMIN') throw new AppError(403, 'Only an admin can do this.');
  next();
}
