import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { displayDate, isoDate, today } from '../lib/dates';
import { clientWhere, enquiryWhere, projectList, projectWhere, summarise } from '../lib/queries';
import { filters } from '../lib/schemas';
import { toCsv, toPdf, type Report } from '../lib/export';

export const reportsRouter = Router();

const reportQuery = filters.extend({
  type: z.enum(['projects', 'clients', 'enquiries']).default('projects'),
  ids: z.preprocess((v) => (typeof v === 'string' && v ? v.split(',') : undefined), z.array(z.uuid()).max(2000).optional()),
});

const LABELS: Record<string, string> = {
  WEBSITE: 'Website development', UI_UX: 'UI/UX design', SOFTWARE: 'Software development', AI: 'AI solutions',
  WEBSITE_FORM: 'Website form', SOCIAL_MEDIA: 'Social media', WALK_IN: 'Walk-in',
};
const label = (v: string) => LABELS[v] ?? (v[0] + v.slice(1).toLowerCase()).replaceAll('_', ' ');

async function build(query: unknown): Promise<Report> {
  const { type, ids, ...f } = reportQuery.parse(query);
  const selected = ids ? { id: { in: ids } } : {};
  if (type === 'projects') {
    const rows = (await prisma.project.findMany({ where: { AND: [projectWhere(f), selected] }, include: projectList, orderBy: { deadline: 'asc' } })).map(summarise);
    return {
      type, title: 'Projects report',
      columns: ['Project', 'Client', 'Service', 'Status', 'Priority', 'Start', 'Deadline', 'Progress'],
      summary: [['Projects', rows.length], ['Completed', rows.filter((r) => r.status === 'COMPLETED').length], ['Overdue', rows.filter((r) => r.isOverdue).length]],
      rows: rows.map((r) => ({ id: r.id, sample: r.isSample, cells: [r.title, r.client.companyName, label(r.service), label(r.status) + (r.isOverdue ? ' (overdue)' : ''), label(r.priority), displayDate(r.startDate), displayDate(r.deadline), `${r.progress}%`] })),
    };
  }
  if (type === 'enquiries') {
    const rows = await prisma.enquiry.findMany({ where: { AND: [enquiryWhere(f), selected] }, orderBy: { receivedOn: 'desc' } });
    return {
      type, title: 'Enquiries report',
      columns: ['Company', 'Contact', 'Email', 'Phone', 'Service', 'Source', 'Status', 'Received'],
      summary: [['Enquiries', rows.length], ['Confirmed', rows.filter((r) => r.status === 'CONFIRMED').length], ['Lost', rows.filter((r) => r.status === 'LOST').length]],
      rows: rows.map((r) => ({ id: r.id, sample: r.isSample, cells: [r.companyName, r.contactName, r.email ?? '', r.phone ?? '', label(r.service), label(r.source), label(r.status), displayDate(r.receivedOn)] })),
    };
  }
  const rows = await prisma.client.findMany({
    where: { AND: [clientWhere({ ...f, archived: f.archived ?? 'all' }), selected] }, orderBy: { companyName: 'asc' }, include: { projects: { select: { status: true } } },
  });
  return {
    type, title: 'Clients report',
    columns: ['Company', 'Contact', 'Email', 'Phone', 'Services', 'Projects', 'Completed', 'Status'],
    summary: [['Clients', rows.length], ['Archived', rows.filter((r) => r.isArchived).length], ['Projects', rows.reduce((n, r) => n + r.projects.length, 0)]],
    rows: rows.map((r) => ({ id: r.id, sample: r.isSample, cells: [r.companyName, r.contactName, r.email ?? '', r.phone ?? '', r.services.map(label).join(', '), String(r.projects.length), String(r.projects.filter((p) => p.status === 'COMPLETED').length), r.isArchived ? 'Archived' : 'Active'] })),
  };
}

reportsRouter.get('/reports', async (req, res) => { res.json(await build(req.query)); });

reportsRouter.get('/reports/export', async (req, res) => {
  const format = z.enum(['csv', 'pdf']).parse(req.query.format);
  const report = await build(req.query);
  res.attachment(`clientflow-${report.type}-${isoDate(today())}.${format}`);
  if (format === 'csv') res.type('text/csv').send(toCsv(report));
  else toPdf(report, res.type('application/pdf'));
});
