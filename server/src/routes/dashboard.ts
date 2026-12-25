import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { addDays, isoDate, today } from '../lib/dates';
import { ACTIVE, overdueWhere, projectList, summarise } from '../lib/queries';

export const dashboardRouter = Router();

dashboardRouter.get('/dashboard', async (_req, res) => {
  const now = today();
  const firstMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  const company = { select: { id: true, companyName: true } };

  const [clients, enquiryGroups, projectGroups, overdueCount, dueCount, overdueProjects, dueFollowUps, upcomingProjects, upcomingTasks, recentEnquiries, activity, stageGroups, clientsWithWork, completions] =
    await Promise.all([
      prisma.client.count({ where: { isArchived: false } }),
      prisma.enquiry.groupBy({ by: ['status'], _count: true }),
      prisma.project.groupBy({ by: ['status'], _count: true }),
      prisma.project.count({ where: overdueWhere() }),
      prisma.followUp.count({ where: { isDone: false, dueOn: { lte: now } } }),
      prisma.project.findMany({ where: overdueWhere(), include: projectList, orderBy: { deadline: 'asc' }, take: 5 }),
      prisma.followUp.findMany({ where: { isDone: false, dueOn: { lte: now } }, include: { enquiry: company, client: company }, orderBy: { dueOn: 'asc' }, take: 5 }),
      prisma.project.findMany({ where: { status: { in: ACTIVE }, deadline: { gte: now, lte: addDays(now, 30) } }, include: projectList, orderBy: { deadline: 'asc' }, take: 8 }),
      prisma.task.findMany({
        where: { isDone: false, dueOn: { gte: now, lte: addDays(now, 30) }, project: { status: { in: ACTIVE } } },
        include: { project: { select: { id: true, title: true } } }, orderBy: { dueOn: 'asc' }, take: 8,
      }),
      prisma.enquiry.findMany({ where: { receivedOn: { gte: firstMonth } }, select: { receivedOn: true, status: true } }),
      prisma.activity.findMany({ orderBy: { createdAt: 'desc' }, take: 8, include: { user: { select: { name: true } } } }),
      prisma.project.groupBy({ by: ['service', 'status'], _count: true }),
      prisma.client.count({ where: { isArchived: false, projects: { some: { status: { in: ACTIVE } } } } }),
      prisma.project.findMany({ where: { status: 'COMPLETED', completedAt: { gte: firstMonth } }, select: { completedAt: true } }),
    ]);

  const enquiries = Object.fromEntries(enquiryGroups.map((g) => [g.status, g._count])) as Record<string, number>;
  const projects = Object.fromEntries(projectGroups.map((g) => [g.status, g._count])) as Record<string, number>;

  const months = Array.from({ length: 12 }, (_, i) => {
    const key = isoDate(new Date(Date.UTC(firstMonth.getUTCFullYear(), firstMonth.getUTCMonth() + i, 1))).slice(0, 7);
    const rows = recentEnquiries.filter((e) => isoDate(e.receivedOn).startsWith(key));
    const confirmed = rows.filter((e) => e.status === 'CONFIRMED').length;
    const lost = rows.filter((e) => e.status === 'LOST').length;
    const completed = completions.filter((p) => isoDate(p.completedAt!).startsWith(key)).length;
    return { month: key, received: rows.length, confirmed, lost, open: rows.length - confirmed - lost, completed };
  });

  res.json({
    today: isoDate(now),
    totals: {
      clients,
      clientsWithWork,
      newEnquiries: enquiries.NEW ?? 0,
      activeProjects: ACTIVE.reduce((sum, s) => sum + (projects[s] ?? 0), 0),
      completedProjects: projects.COMPLETED ?? 0,
      overdueProjects: overdueCount,
      dueFollowUps: dueCount,
    },
    enquiries,
    projects,
    /** How many projects each service has at each stage. */
    stages: stageGroups.map((g) => ({ service: g.service, status: g.status, count: g._count })),
    months,
    overdueProjects: overdueProjects.map(summarise),
    dueFollowUps,
    upcoming: [
      ...upcomingProjects.map((p) => ({ kind: 'project' as const, id: p.id, projectId: p.id, title: p.title, detail: p.client.companyName, dueOn: p.deadline })),
      ...upcomingTasks.map((t) => ({ kind: t.isMilestone ? ('milestone' as const) : ('task' as const), id: t.id, projectId: t.project.id, title: t.title, detail: t.project.title, dueOn: t.dueOn! })),
    ].sort((a, b) => a.dueOn.getTime() - b.dueOn.getTime()).slice(0, 8),
    activity,
  });
});
