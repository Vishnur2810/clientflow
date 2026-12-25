import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { ProjectStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { adminOnly } from '../lib/auth';
import { AppError, notFound } from '../lib/errors';
import { progressOf, projectList, projectWhere, summarise } from '../lib/queries';
import { documentInput, filters, projectInput, statusInput, taskInput, taskPatch } from '../lib/schemas';

export const projectsRouter = Router();

const FILE_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.txt': 'text/plain', '.csv': 'text/csv', '.zip': 'application/zip',
  '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint', '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

const LABEL: Record<ProjectStatus, string> = {
  PLANNING: 'Planning', IN_PROGRESS: 'In progress', UNDER_REVIEW: 'Under review', COMPLETED: 'Completed', ON_HOLD: 'On hold',
};
/** Keeps the first completion date when a finished project is only edited. */
const completion = (status: ProjectStatus, previous?: Date | null) => (status === 'COMPLETED' ? previous ?? new Date() : null);

projectsRouter.get('/projects', async (req, res) => {
  const projects = await prisma.project.findMany({ where: projectWhere(filters.parse(req.query)), include: projectList, orderBy: { deadline: 'asc' } });
  res.json(projects.map(summarise));
});

projectsRouter.post('/projects', async (req, res) => {
  const data = projectInput.parse(req.body);
  const client = await prisma.client.findUnique({ where: { id: data.clientId } });
  if (!client) throw notFound('This client');
  if (client.isArchived) throw new AppError(409, 'This client is archived. Restore it first.');
  const project = await prisma.project.create({ data: { ...data, completedAt: completion(data.status) } });
  await prisma.activity.create({ data: { summary: `created project ${project.title}`, userId: req.user.id, projectId: project.id, clientId: client.id } });
  res.status(201).json(project);
});

projectsRouter.get('/projects/:id', async (req, res) => {
  const project = await prisma.project.findUnique({
    where: { id: String(req.params.id) },
    include: {
      client: { select: { id: true, companyName: true, contactName: true, email: true, phone: true } },
      enquiry: { select: { id: true, receivedOn: true } },
      tasks: { orderBy: [{ dueOn: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }], include: { assignee: { select: { id: true, name: true } } } },
      // The file contents are left out here and sent only on download.
      documents: { orderBy: { createdAt: 'desc' }, select: { id: true, name: true, mimeType: true, size: true, category: true, createdAt: true, uploadedById: true, uploadedBy: { select: { name: true } } } },
      activities: { orderBy: { createdAt: 'desc' }, take: 20, include: { user: { select: { name: true } } } },
    },
  });
  if (!project) throw notFound('This project');
  res.json({ ...project, ...progressOf(project) });
});

projectsRouter.put('/projects/:id', async (req, res) => {
  const id = String(req.params.id);
  const data = projectInput.parse(req.body);
  const before = await prisma.project.findUnique({ where: { id } });
  if (!before) throw notFound('This project');
  const project = await prisma.project.update({ where: { id }, data: { ...data, completedAt: completion(data.status, before.completedAt) } });
  const change = before.status !== project.status ? `moved ${project.title} to ${LABEL[project.status]}` : `updated ${project.title}`;
  await prisma.activity.create({ data: { summary: change, userId: req.user.id, projectId: id, clientId: project.clientId } });
  res.json(project);
});

projectsRouter.patch('/projects/:id/status', async (req, res) => {
  const id = String(req.params.id);
  const { status } = statusInput.parse(req.body);
  const before = await prisma.project.findUnique({ where: { id } });
  if (!before) throw notFound('This project');
  const project = await prisma.project.update({ where: { id }, data: { status, completedAt: completion(status, before.completedAt) }, include: projectList });
  if (before.status !== status) {
    await prisma.activity.create({ data: { summary: `moved ${project.title} to ${LABEL[status]}`, userId: req.user.id, projectId: id, clientId: project.clientId } });
  }
  res.json(summarise(project));
});

projectsRouter.delete('/projects/:id', adminOnly, async (req, res) => {
  await prisma.project.delete({ where: { id: String(req.params.id) } });
  res.status(204).end();
});

projectsRouter.post('/projects/:id/tasks', async (req, res) => {
  const projectId = String(req.params.id);
  const task = await prisma.task.create({ data: { ...taskInput.parse(req.body), projectId } });
  await prisma.activity.create({ data: { summary: `added ${task.isMilestone ? 'milestone' : 'task'} ${task.title}`, userId: req.user.id, projectId } });
  res.status(201).json(task);
});

projectsRouter.patch('/tasks/:id', async (req, res) => {
  const data = taskPatch.parse(req.body);
  const task = await prisma.task.update({
    where: { id: String(req.params.id) },
    data: { ...data, ...(data.isDone !== undefined && { doneAt: data.isDone ? new Date() : null }) },
  });
  if (data.isDone !== undefined) {
    await prisma.activity.create({ data: { summary: `${data.isDone ? 'finished' : 'reopened'} ${task.title}`, userId: req.user.id, projectId: task.projectId } });
  }
  res.json(task);
});

projectsRouter.delete('/tasks/:id', async (req, res) => {
  await prisma.task.delete({ where: { id: String(req.params.id) } });
  res.status(204).end();
});

projectsRouter.post('/projects/:id/documents', upload.single('file'), async (req, res) => {
  const projectId = String(req.params.id);
  if (!req.file) throw new AppError(400, 'Choose a file to upload.');
  if (!req.file.size) throw new AppError(400, 'This file is empty.');
  // Browsers send the name as UTF-8, but the upload parser reads it as Latin-1.
  const name = path.basename(Buffer.from(req.file.originalname, 'latin1').toString('utf8')).slice(-200);
  const mimeType = FILE_TYPES[path.extname(name).toLowerCase()];
  if (!mimeType) throw new AppError(415, 'Upload a PDF, image, Office file, text, CSV or ZIP.');
  const { category } = documentInput.parse(req.body ?? {});
  const document = await prisma.document.create({
    data: { projectId, name, mimeType, category, size: req.file.size, data: new Uint8Array(req.file.buffer), uploadedById: req.user.id },
    omit: { data: true },
  });
  await prisma.activity.create({ data: { summary: `uploaded ${name}`, userId: req.user.id, projectId } });
  res.status(201).json(document);
});

projectsRouter.get('/documents/:id/download', async (req, res) => {
  const document = await prisma.document.findUnique({ where: { id: String(req.params.id) } });
  if (!document) throw notFound('This file');
  res.attachment(document.name).type(document.mimeType).send(Buffer.from(document.data));
});

projectsRouter.delete('/documents/:id', async (req, res) => {
  const document = await prisma.document.findUnique({ where: { id: String(req.params.id) }, omit: { data: true } });
  if (!document) throw notFound('This file');
  if (req.user.role !== 'ADMIN' && document.uploadedById !== req.user.id) throw new AppError(403, 'Only an admin or the person who uploaded this file can delete it.');
  await prisma.document.delete({ where: { id: document.id } });
  await prisma.activity.create({ data: { summary: `deleted ${document.name}`, userId: req.user.id, projectId: document.projectId } });
  res.status(204).end();
});
