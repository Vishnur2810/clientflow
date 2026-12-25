import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { prisma } from '../lib/prisma';
import { adminOnly, authenticate, signToken } from '../lib/auth';
import { AppError, notFound } from '../lib/errors';
import { loginInput, passwordInput, userInput, userPatch } from '../lib/schemas';

export const authRouter = Router();
const publicUser = { id: true, name: true, email: true, role: true, isActive: true, createdAt: true } as const;
const DUMMY_HASH = bcrypt.hashSync('no-such-user', 10);

const loginLimit = rateLimit({
  windowMs: 15 * 60_000, limit: 10, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
});

// On a public demo the sign-in page opens with the sample admin filled in. Off unless DEMO_LOGIN is "true".
const SAMPLE_EMAILS = ['admin@clientflow.test', 'meera@clientflow.test', 'arjun@clientflow.test'];
const demoLogin = () => process.env.DEMO_LOGIN === 'true' && Boolean(process.env.DEMO_PASSWORD);
/** Everyone shares these accounts, so one visitor must not be able to lock out the rest. */
const protectSample = (email: string) => {
  if (demoLogin() && SAMPLE_EMAILS.includes(email)) throw new AppError(403, 'This sample account is shared, so its password and access cannot be changed.');
};

authRouter.get('/auth/demo', (_req, res) => {
  res.json(demoLogin() ? { email: SAMPLE_EMAILS[0], password: process.env.DEMO_PASSWORD } : null);
});

authRouter.post('/auth/login', loginLimit, async (req, res) => {
  const { email, password } = loginInput.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  // Always compare a hash, so the response time does not reveal which emails exist.
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user?.isActive || !matches) throw new AppError(401, 'The email or password is incorrect.');
  res.json({ token: signToken(user.id), user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

authRouter.use(authenticate);

authRouter.get('/auth/me', (req, res) => { res.json(req.user); });

authRouter.post('/auth/password', async (req, res) => {
  const input = passwordInput.parse(req.body);
  protectSample(req.user.email);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user.id } });
  if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) throw new AppError(400, 'Your current password is incorrect.');
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(input.newPassword, 10) } });
  res.json({ ok: true });
});

// Names only: every signed-in user needs these to assign tasks.
authRouter.get('/team', async (_req, res) => {
  res.json(await prisma.user.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }));
});

authRouter.get('/users', adminOnly, async (_req, res) => {
  res.json(await prisma.user.findMany({ select: publicUser, orderBy: { name: 'asc' } }));
});

authRouter.post('/users', adminOnly, async (req, res) => {
  const { password, ...input } = userInput.parse(req.body);
  if (await prisma.user.findUnique({ where: { email: input.email } })) throw new AppError(409, 'Someone already uses this email address.');
  res.status(201).json(await prisma.user.create({ data: { ...input, passwordHash: await bcrypt.hash(password, 10) }, select: publicUser }));
});

authRouter.patch('/users/:id', adminOnly, async (req, res) => {
  const id = String(req.params.id);
  const { password, ...input } = userPatch.parse(req.body);
  if (id === req.user.id) throw new AppError(400, 'You cannot change your own access. Ask another admin.');
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw notFound('This user');
  protectSample(target.email);
  res.json(await prisma.user.update({ where: { id }, data: { ...input, ...(password && { passwordHash: await bcrypt.hash(password, 10) }) }, select: publicUser }));
});
