import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import multer from 'multer';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const notFound = (what: string) => new AppError(404, `${what} was not found. It may have been deleted.`);

// Express recognises an error handler by its four arguments, so _next must stay.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) fields[issue.path.join('.')] ??= issue.message;
    return res.status(400).json({ error: err.issues[0]?.message ?? 'Check the form and try again.', fields });
  }
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    return res.status(tooBig ? 413 : 400).json({ error: tooBig ? 'The file is larger than 5 MB.' : 'The file could not be uploaded.' });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'This record was not found. It may have been deleted.' });
    if (err.code === 'P2002') return res.status(409).json({ error: 'A record with these details already exists.' });
    if (err.code === 'P2003') return res.status(400).json({ error: 'A linked record no longer exists. Refresh and try again.' });
  }
  const status = (err as { status?: number })?.status;
  if (status && status >= 400 && status < 500) return res.status(status).json({ error: 'The request could not be read.' });
  console.error(err);
  return res.status(500).json({ error: 'Something went wrong on the server. Try again.' });
}
