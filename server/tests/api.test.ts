import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { addDays, isoDate, today } from '../src/lib/dates';

if (!process.env.DATABASE_URL?.includes('schema=test')) throw new Error('Refusing to run outside the test schema');

const day = (n: number) => isoDate(addDays(today(), n));
let admin = '';
let member = '';
const as = (token: string) => ({
  get: (url: string) => request(app).get(`/api${url}`).set('Authorization', `Bearer ${token}`),
  post: (url: string, body?: object) => request(app).post(`/api${url}`).set('Authorization', `Bearer ${token}`).send(body),
  put: (url: string, body: object) => request(app).put(`/api${url}`).set('Authorization', `Bearer ${token}`).send(body),
  patch: (url: string, body: object) => request(app).patch(`/api${url}`).set('Authorization', `Bearer ${token}`).send(body),
  del: (url: string) => request(app).delete(`/api${url}`).set('Authorization', `Bearer ${token}`),
});
const login = async (email: string) => (await request(app).post('/api/auth/login').send({ email, password: 'password123' })).body.token as string;
const client = (over = {}) => ({ companyName: 'Acme', contactName: 'Asha', services: ['WEBSITE'], ...over });
const enquiry = (over = {}) => ({ companyName: 'Orbit Labs', contactName: 'Ravi', service: 'AI', source: 'EMAIL', receivedOn: day(0), ...over });
const project = (over = {}) => ({ title: 'New site', service: 'WEBSITE', startDate: day(-10), deadline: day(10), ...over });

beforeAll(async () => {
  await prisma.$transaction([prisma.activity.deleteMany(), prisma.followUp.deleteMany(), prisma.project.deleteMany(), prisma.enquiry.deleteMany(), prisma.client.deleteMany(), prisma.user.deleteMany()]);
  const passwordHash = await bcrypt.hash('password123', 4);
  await prisma.user.createMany({ data: [{ name: 'Ad', email: 'ad@x.test', role: 'ADMIN', passwordHash }, { name: 'Mem', email: 'mem@x.test', passwordHash }, { name: 'Off', email: 'off@x.test', isActive: false, passwordHash }] });
  admin = await login('ad@x.test');
  member = await login('mem@x.test');
});
afterAll(() => prisma.$disconnect());

describe('access', () => {
  it('shares the demo account only when it is turned on, and keeps it from being changed', async () => {
    delete process.env.DEMO_LOGIN;
    expect((await request(app).get('/api/auth/demo')).body).toBeNull();
    process.env.DEMO_LOGIN = 'true';
    process.env.DEMO_PASSWORD = 'password123';
    expect((await request(app).get('/api/auth/demo')).body).toEqual({ email: 'admin@clientflow.test', password: 'password123' });
    const passwordHash = await bcrypt.hash('password123', 4);
    const shared = await prisma.user.create({ data: { name: 'Shared', email: 'admin@clientflow.test', role: 'ADMIN', passwordHash } });
    const token = await login(shared.email);
    expect((await as(token).post('/auth/password', { currentPassword: 'password123', newPassword: 'changed-pass' })).status).toBe(403);
    expect((await as(admin).patch(`/users/${shared.id}`, { isActive: false })).status).toBe(403);
    expect((await as(admin).patch(`/users/${shared.id}`, { password: 'changed-pass' })).status).toBe(403);
    delete process.env.DEMO_LOGIN;
    expect((await as(admin).patch(`/users/${shared.id}`, { isActive: false })).status).toBe(200);
    await prisma.user.delete({ where: { id: shared.id } });
  });

  it('rejects missing tokens, wrong passwords and disabled accounts', async () => {
    expect((await request(app).get('/api/dashboard')).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'ad@x.test', password: 'nope' })).status).toBe(401);
    expect(await login('off@x.test')).toBeUndefined();
  });
  it('keeps admin actions from members', async () => {
    const { body } = await as(member).post('/clients', client({ companyName: 'Guarded' }));
    expect((await as(member).post(`/clients/${body.id}/archive`)).status).toBe(403);
    expect((await as(member).get('/users')).status).toBe(403);
    expect((await as(admin).post(`/clients/${body.id}/archive`)).body.isArchived).toBe(true);
    expect((await as(member).get('/clients?q=guarded')).body).toHaveLength(0);
    expect((await as(member).get('/clients?q=guarded&archived=true')).body).toHaveLength(1);
    expect((await as(member).post('/projects', project({ clientId: body.id }))).status).toBe(409);
  });
});

describe('clients', () => {
  it('validates and tidies the form', async () => {
    const bad = await as(member).post('/clients', client({ companyName: ' ', email: 'x' }));
    expect(bad.status).toBe(400);
    expect(Object.keys(bad.body.fields).sort()).toEqual(['companyName', 'email']);
    expect((await as(member).post('/clients', client({ website: 'javascript:alert(1)' }))).status).toBe(400);
    const good = await as(member).post('/clients', client({ website: 'acme.example', phone: '' }));
    expect(good.body).toMatchObject({ website: 'https://acme.example', phone: null });
  });
});

describe('enquiry to delivery', () => {
  it('converts an enquiry once and creates its client and project', async () => {
    const { body: e } = await as(member).post('/enquiries', enquiry());
    const body = project({ title: 'Orbit assistant', service: 'AI' });
    const [a, b] = await Promise.all([as(member).post(`/enquiries/${e.id}/convert`, body), as(member).post(`/enquiries/${e.id}/convert`, body)]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(await prisma.client.count({ where: { companyName: 'Orbit Labs' } })).toBe(1);
    const saved = (await as(member).get(`/enquiries/${e.id}`)).body;
    expect(saved).toMatchObject({ status: 'CONFIRMED', client: { companyName: 'Orbit Labs' }, project: { title: 'Orbit assistant' } });
    expect((await as(member).put(`/enquiries/${e.id}`, enquiry({ status: 'LOST' }))).status).toBe(409);
  });

  it('tracks tasks, progress, status and overdue work', async () => {
    const { body: c } = await as(member).post('/clients', client({ companyName: 'Late Co' }));
    expect((await as(member).post('/projects', project({ clientId: c.id, deadline: day(-20) }))).status).toBe(400);
    const { body: p } = await as(member).post('/projects', project({ clientId: c.id, deadline: day(-1) }));
    const { body: t } = await as(member).post(`/projects/${p.id}/tasks`, { title: 'One', dueOn: day(1) });
    await as(member).post(`/projects/${p.id}/tasks`, { title: 'Two', isMilestone: true });
    await as(member).patch(`/tasks/${t.id}`, { isDone: true });
    expect((await as(member).get(`/projects/${p.id}`)).body).toMatchObject({ progress: 50, taskDone: 1, taskTotal: 2, isOverdue: true });
    expect((await as(member).get('/projects?overdue=true&q=late')).body).toHaveLength(1);
    const done = await as(member).patch(`/projects/${p.id}/status`, { status: 'COMPLETED' });
    expect(done.body.isOverdue).toBe(false);
    expect(done.body.completedAt).toBeTruthy();
    expect((await as(member).get('/projects?status=NONSENSE')).status).toBe(400);
  });

  it('requires a follow-up to belong to exactly one record', async () => {
    const { body: c } = await as(member).post('/clients', client({ companyName: 'Call Me' }));
    expect((await as(member).post('/follow-ups', { dueOn: day(0), notes: 'Hi' })).status).toBe(400);
    const { body: f } = await as(member).post('/follow-ups', { dueOn: day(0), notes: 'Hi', clientId: c.id });
    expect((await as(member).get('/dashboard')).body.dueFollowUps.map((x: { id: string }) => x.id)).toContain(f.id);
    await as(member).patch(`/follow-ups/${f.id}`, { isDone: true });
    expect((await as(member).get('/follow-ups?state=done')).body[0].id).toBe(f.id);
  });
});

describe('documents', () => {
  it('stores, returns and protects files', async () => {
    const { body: c } = await as(member).post('/clients', client({ companyName: 'Files Co' }));
    const { body: p } = await as(member).post('/projects', project({ clientId: c.id }));
    const send = (name: string, data: Buffer) => request(app).post(`/api/projects/${p.id}/documents`).set('Authorization', `Bearer ${admin}`).field('category', 'BRIEF').attach('file', data, name);
    expect((await send('page.html', Buffer.from('<script>'))).status).toBe(415);
    expect((await send('big.pdf', Buffer.alloc(5 * 1024 * 1024 + 1))).status).toBe(413);
    const { body: d } = await send('notes.txt', Buffer.from('hello'));
    expect(d.data).toBeUndefined();
    const file = await as(member).get(`/documents/${d.id}/download`);
    expect(file.text).toBe('hello');
    expect(file.headers['content-disposition']).toContain('attachment');
    expect((await as(member).del(`/documents/${d.id}`)).status).toBe(403);
    expect((await as(admin).del(`/documents/${d.id}`)).status).toBe(204);
  });
});

describe('dashboard and reports', () => {
  it('counts what is in the database', async () => {
    const before = (await as(member).get('/dashboard')).body.totals;
    await as(member).post('/enquiries', enquiry({ companyName: 'Counted' }));
    await as(member).post('/clients', client({ companyName: 'Counted' }));
    const { totals: after, months, stages } = (await as(member).get('/dashboard')).body;
    expect(months).toHaveLength(12);
    expect(months.at(-1).received).toBeGreaterThan(0);
    expect(stages.reduce((n: number, s: { count: number }) => n + s.count, 0)).toBe(await prisma.project.count());
    expect(after.newEnquiries).toBe(before.newEnquiries + 1);
    expect(after.clients).toBe(before.clients + 1);
    expect(after.completedProjects).toBe(await prisma.project.count({ where: { status: 'COMPLETED' } }));
  });
  it('exports only the selected rows and disarms formulas', async () => {
    const { body: c } = await as(member).post('/clients', client({ companyName: '=HYPERLINK("x")', phone: '+91 90000 10000' }));
    const report = (await as(member).get(`/reports?type=clients&ids=${c.id}`)).body;
    expect(report.rows).toHaveLength(1);
    const csv = await as(member).get(`/reports/export?type=clients&format=csv&ids=${c.id}`);
    expect(csv.text.trim().split('\r\n')).toHaveLength(2);
    expect(csv.text).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv.text).toContain('"+91 90000 10000"');
    const pdf = await as(member).get('/reports/export?type=projects&format=pdf').buffer(true).parse((r, cb) => { const b: Buffer[] = []; r.on('data', (x) => b.push(x)); r.on('end', () => cb(null, Buffer.concat(b))); });
    expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF');
  });
});
