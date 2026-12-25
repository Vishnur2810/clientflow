import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { adminOnly } from '../lib/auth';
import { notFound } from '../lib/errors';
import { ACTIVE, clientWhere, projectList, summarise } from '../lib/queries';
import { clientInput, filters } from '../lib/schemas';

export const clientsRouter = Router();

clientsRouter.get('/clients', async (req, res) => {
  const clients = await prisma.client.findMany({
    where: clientWhere(filters.parse(req.query)),
    orderBy: { companyName: 'asc' },
    include: {
      projects: { select: { status: true } },
      followUps: { where: { isDone: false }, orderBy: { dueOn: 'asc' }, take: 1, select: { dueOn: true } },
    },
  });
  res.json(clients.map(({ projects, followUps, ...client }) => ({
    ...client,
    projectCount: projects.length,
    activeProjects: projects.filter((p) => ACTIVE.includes(p.status)).length,
    nextFollowUp: followUps[0]?.dueOn ?? null,
  })));
});

clientsRouter.post('/clients', async (req, res) => {
  const data = clientInput.parse(req.body);
  const client = await prisma.client.create({ data });
  await prisma.activity.create({ data: { summary: `added client ${client.companyName}`, userId: req.user.id, clientId: client.id } });
  res.status(201).json(client);
});

clientsRouter.get('/clients/:id', async (req, res) => {
  const client = await prisma.client.findUnique({
    where: { id: String(req.params.id) },
    include: {
      enquiries: { orderBy: { receivedOn: 'desc' } },
      projects: { orderBy: { deadline: 'asc' }, include: projectList },
      followUps: { orderBy: [{ isDone: 'asc' }, { dueOn: 'asc' }], include: { createdBy: { select: { name: true } } } },
    },
  });
  if (!client) throw notFound('This client');
  res.json({ ...client, projects: client.projects.map(summarise) });
});

clientsRouter.put('/clients/:id', async (req, res) => {
  const id = String(req.params.id);
  const client = await prisma.client.update({ where: { id }, data: clientInput.parse(req.body) });
  await prisma.activity.create({ data: { summary: `updated client ${client.companyName}`, userId: req.user.id, clientId: id } });
  res.json(client);
});

for (const [action, isArchived] of [['archive', true], ['restore', false]] as const) {
  clientsRouter.post(`/clients/:id/${action}`, adminOnly, async (req, res) => {
    const id = String(req.params.id);
    const client = await prisma.client.update({ where: { id }, data: { isArchived, archivedAt: isArchived ? new Date() : null } });
    await prisma.activity.create({ data: { summary: `${action}d client ${client.companyName}`, userId: req.user.id, clientId: id } });
    res.json(client);
  });
}
