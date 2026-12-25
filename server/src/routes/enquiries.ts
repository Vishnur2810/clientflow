import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { adminOnly } from '../lib/auth';
import { AppError, notFound } from '../lib/errors';
import { enquiryWhere } from '../lib/queries';
import { convertInput, enquiryInput, filters, followUpInput, followUpPatch } from '../lib/schemas';

export const enquiriesRouter = Router();

enquiriesRouter.get('/enquiries', async (req, res) => {
  const enquiries = await prisma.enquiry.findMany({
    where: enquiryWhere(filters.parse(req.query)),
    orderBy: [{ receivedOn: 'desc' }, { createdAt: 'desc' }],
    include: {
      project: { select: { id: true, title: true } },
      followUps: { where: { isDone: false }, orderBy: { dueOn: 'asc' }, take: 1, select: { dueOn: true, nextAction: true } },
    },
  });
  res.json(enquiries.map(({ followUps, ...e }) => ({ ...e, nextFollowUp: followUps[0] ?? null })));
});

enquiriesRouter.post('/enquiries', async (req, res) => {
  const enquiry = await prisma.enquiry.create({ data: enquiryInput.parse(req.body) });
  await prisma.activity.create({ data: { summary: `recorded an enquiry from ${enquiry.companyName}`, userId: req.user.id, clientId: enquiry.clientId } });
  res.status(201).json(enquiry);
});

enquiriesRouter.get('/enquiries/:id', async (req, res) => {
  const enquiry = await prisma.enquiry.findUnique({
    where: { id: String(req.params.id) },
    include: {
      client: { select: { id: true, companyName: true } },
      project: { select: { id: true, title: true } },
      followUps: { orderBy: [{ isDone: 'asc' }, { dueOn: 'asc' }], include: { createdBy: { select: { name: true } } } },
    },
  });
  if (!enquiry) throw notFound('This enquiry');
  // Offered when converting, so the same company is not added twice.
  const matchingClient = enquiry.clientId ? null : await prisma.client.findFirst({
    where: { companyName: { equals: enquiry.companyName, mode: 'insensitive' }, isArchived: false }, select: { id: true, companyName: true },
  });
  res.json({ ...enquiry, matchingClient });
});

enquiriesRouter.put('/enquiries/:id', async (req, res) => {
  const id = String(req.params.id);
  const data = enquiryInput.parse(req.body);
  const before = await prisma.enquiry.findUnique({ where: { id }, include: { project: true } });
  if (!before) throw notFound('This enquiry');
  if (before.project && data.status !== 'CONFIRMED') throw new AppError(409, 'This enquiry already became a project, so it stays confirmed.');
  const enquiry = await prisma.enquiry.update({ where: { id }, data });
  if (before.status !== enquiry.status) {
    const label = enquiry.status.toLowerCase().replace('_', ' ');
    await prisma.activity.create({ data: { summary: `marked the ${enquiry.companyName} enquiry as ${label}`, userId: req.user.id, clientId: enquiry.clientId } });
  }
  res.json(enquiry);
});

enquiriesRouter.delete('/enquiries/:id', adminOnly, async (req, res) => {
  await prisma.enquiry.delete({ where: { id: String(req.params.id) } });
  res.status(204).end();
});

/** Confirms an enquiry: reuses or creates the client, then creates the project. All of it happens, or none of it. */
enquiriesRouter.post('/enquiries/:id/convert', async (req, res) => {
  const { clientId, ...input } = convertInput.parse(req.body);
  const project = await prisma.$transaction(async (tx) => {
    const enquiry = await tx.enquiry.findUnique({ where: { id: String(req.params.id) }, include: { project: true } });
    if (!enquiry) throw notFound('This enquiry');
    if (enquiry.project) throw new AppError(409, 'This enquiry has already been converted.');
    const linkedId = clientId ?? enquiry.clientId;
    const client = linkedId
      ? await tx.client.findUnique({ where: { id: linkedId } })
      : await tx.client.create({
          data: {
            companyName: enquiry.companyName, contactName: enquiry.contactName, email: enquiry.email, phone: enquiry.phone,
            serviceRequirements: enquiry.details, services: [enquiry.service], isSample: enquiry.isSample,
          },
        });
    if (!client) throw notFound('This client');
    if (client.isArchived) throw new AppError(409, 'This client is archived. Restore it first.');
    const created = await tx.project.create({ data: { ...input, clientId: client.id, enquiryId: enquiry.id, isSample: enquiry.isSample } });
    await tx.enquiry.update({ where: { id: enquiry.id }, data: { status: 'CONFIRMED', clientId: client.id } });
    await tx.activity.create({
      data: { summary: `turned the ${enquiry.companyName} enquiry into ${created.title}`, userId: req.user.id, clientId: client.id, projectId: created.id },
    });
    return created;
  });
  res.status(201).json(project);
});

const followUpLinks = {
  enquiry: { select: { id: true, companyName: true, contactName: true } },
  client: { select: { id: true, companyName: true, contactName: true } },
  createdBy: { select: { name: true } },
} as const;

enquiriesRouter.get('/follow-ups', async (req, res) => {
  const isDone = req.query.state === 'done';
  res.json(await prisma.followUp.findMany({
    where: { isDone }, include: followUpLinks, orderBy: isDone ? { doneAt: 'desc' } : { dueOn: 'asc' }, take: isDone ? 100 : undefined,
  }));
});

enquiriesRouter.post('/follow-ups', async (req, res) => {
  const data = followUpInput.parse(req.body);
  const followUp = await prisma.followUp.create({ data: { ...data, createdById: req.user.id }, include: followUpLinks });
  const name = followUp.enquiry?.companyName ?? followUp.client?.companyName;
  await prisma.activity.create({ data: { summary: `added a follow-up for ${name}`, userId: req.user.id, clientId: followUp.clientId } });
  res.status(201).json(followUp);
});

enquiriesRouter.patch('/follow-ups/:id', async (req, res) => {
  const data = followUpPatch.parse(req.body);
  res.json(await prisma.followUp.update({
    where: { id: String(req.params.id) },
    data: { ...data, ...(data.isDone !== undefined && { doneAt: data.isDone ? new Date() : null }) },
    include: followUpLinks,
  }));
});

enquiriesRouter.delete('/follow-ups/:id', async (req, res) => {
  await prisma.followUp.delete({ where: { id: String(req.params.id) } });
  res.status(204).end();
});
