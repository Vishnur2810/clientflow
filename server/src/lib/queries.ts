import { EnquiryStatus, Prisma, ProjectStatus } from '@prisma/client';
import { AppError } from './errors';
import { today } from './dates';
import type { Filters } from './schemas';

export const ACTIVE: ProjectStatus[] = ['PLANNING', 'IN_PROGRESS', 'UNDER_REVIEW'];

/** Overdue means past the deadline and still being worked on. Paused and finished work is left out. */
export const overdueWhere = (): Prisma.ProjectWhereInput => ({ deadline: { lt: today() }, status: { in: ACTIVE } });

const contains = (q: string) => ({ contains: q, mode: 'insensitive' as const });
const range = (f: Filters) => (f.from || f.to ? { gte: f.from, lte: f.to } : undefined);

function pick<T extends string>(value: string | undefined, allowed: Record<string, T>): T | undefined {
  if (!value) return undefined;
  if (!(value in allowed)) throw new AppError(400, 'That status is not valid.');
  return value as T;
}

export function projectWhere(f: Filters): Prisma.ProjectWhereInput {
  return {
    AND: [
      { clientId: f.clientId, service: f.service, priority: f.priority, deadline: range(f) },
      f.status === 'ACTIVE' ? { status: { in: ACTIVE } } : { status: pick(f.status, ProjectStatus) },
      f.overdue ? overdueWhere() : {},
      f.q ? { OR: [{ title: contains(f.q) }, { description: contains(f.q) }, { scope: contains(f.q) }, { client: { companyName: contains(f.q) } }] } : {},
    ],
  };
}

export function enquiryWhere(f: Filters): Prisma.EnquiryWhereInput {
  return {
    clientId: f.clientId, service: f.service, source: f.source, receivedOn: range(f),
    status: pick(f.status, EnquiryStatus),
    ...(f.q && { OR: [{ companyName: contains(f.q) }, { contactName: contains(f.q) }, { email: contains(f.q) }, { phone: contains(f.q) }, { details: contains(f.q) }] }),
  };
}

export function clientWhere(f: Filters): Prisma.ClientWhereInput {
  return {
    id: f.clientId,
    isArchived: f.archived === 'all' ? undefined : f.archived === 'true',
    ...(f.service && { services: { has: f.service } }),
    ...(range(f) && { createdAt: { gte: f.from, lt: f.to && new Date(f.to.getTime() + 86_400_000) } }),
    ...(f.q && { OR: [{ companyName: contains(f.q) }, { contactName: contains(f.q) }, { email: contains(f.q) }, { phone: contains(f.q) }, { website: contains(f.q) }] }),
  };
}

export const projectList = {
  client: { select: { id: true, companyName: true } },
  tasks: { select: { isDone: true } },
} satisfies Prisma.ProjectInclude;

type WithTasks = { tasks: { isDone: boolean }[]; status: ProjectStatus; deadline: Date };

/** Progress is worked out from finished tasks, never stored, so it cannot drift from the real work. */
export function progressOf(p: WithTasks) {
  const taskTotal = p.tasks.length;
  const taskDone = p.tasks.filter((t) => t.isDone).length;
  const progress = taskTotal ? Math.round((taskDone / taskTotal) * 100) : p.status === 'COMPLETED' ? 100 : 0;
  return { taskTotal, taskDone, progress, isOverdue: p.deadline < today() && ACTIVE.includes(p.status) };
}

export function summarise<T extends WithTasks>({ tasks, ...project }: T) {
  return { ...project, ...progressOf({ tasks, status: project.status, deadline: project.deadline } as WithTasks) };
}
