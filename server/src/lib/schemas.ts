import { DocumentCategory, EnquirySource, EnquiryStatus, Priority, ProjectStatus, Service } from '@prisma/client';
import { z } from 'zod';

const required = (label: string, max = 160) =>
  z.string({ error: `${label} is required.` }).trim().min(1, `${label} is required.`).max(max, `${label} must be ${max} characters or fewer.`);

/** Optional text: an empty box is saved as null, not as an empty string. */
const optional = (max = 4000) =>
  z.string().trim().max(max, `Use ${max} characters or fewer.`).nullish().transform((v) => (v === undefined ? undefined : v || null));

const email = optional(200).refine((v) => !v || z.email().safeParse(v).success, 'Enter a valid email address.');
const phone = optional(30).refine((v) => !v || /^\+?[\d\s()-]{6,}$/.test(v), 'Enter a valid phone number.');
const website = optional(300)
  .transform((v) => (v && !/^[a-z]+:/i.test(v) ? `https://${v}` : v))
  .refine((v) => !v || (/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v) && URL.canParse(v)), 'Enter a valid website address.');

export const date = z.iso.date({ error: 'Choose a date.' }).transform((v) => new Date(`${v}T00:00:00.000Z`));
const service = z.enum(Service, { error: 'Choose a service.' });
const uuid = z.uuid({ error: 'Choose a record from the list.' });

export const clientInput = z.object({
  companyName: required('Company name'),
  contactName: required('Contact name'),
  email, phone, website,
  serviceRequirements: optional(),
  services: z.array(service).max(4).default([]).transform((v) => [...new Set(v)]),
});

export const enquiryInput = z.object({
  companyName: required('Company name'),
  contactName: required('Contact name'),
  email, phone, service,
  source: z.enum(EnquirySource, { error: 'Choose where the enquiry came from.' }),
  status: z.enum(EnquiryStatus).default('NEW'),
  details: optional(),
  receivedOn: date,
  clientId: uuid.nullish(),
});

export const followUpInput = z
  .object({ dueOn: date, notes: required('Discussion notes', 2000), nextAction: optional(300), enquiryId: uuid.nullish(), clientId: uuid.nullish() })
  .refine((v) => Boolean(v.enquiryId) !== Boolean(v.clientId), 'Link the follow-up to one enquiry or one client.');

export const followUpPatch = z.object({
  dueOn: date.optional(), notes: required('Discussion notes', 2000).optional(), nextAction: optional(300), isDone: z.boolean().optional(),
});

const projectFields = {
  title: required('Project title'),
  scope: optional(), description: optional(), service,
  priority: z.enum(Priority).default('MEDIUM'),
  startDate: date, deadline: date,
};
const inOrder = (v: { startDate: Date; deadline: Date }) => v.deadline >= v.startDate;
const orderError = { message: 'The deadline must be on or after the start date.', path: ['deadline'] };

export const projectInput = z.object({ ...projectFields, clientId: uuid, status: z.enum(ProjectStatus).default('PLANNING') }).refine(inOrder, orderError);
export const convertInput = z.object({ ...projectFields, clientId: uuid.nullish() }).refine(inOrder, orderError);
export const statusInput = z.object({ status: z.enum(ProjectStatus) });

export const taskInput = z.object({
  title: required('Task name', 200), isMilestone: z.boolean().default(false), dueOn: date.nullish(), assigneeId: uuid.nullish(),
});
export const taskPatch = z.object({
  title: required('Task name', 200).optional(), isMilestone: z.boolean().optional(), dueOn: date.nullish(),
  assigneeId: uuid.nullish(), isDone: z.boolean().optional(),
});

export const documentInput = z.object({ category: z.enum(DocumentCategory).default('REFERENCE') });

const password = z.string().min(8, 'Use at least 8 characters.').max(72, 'Use 72 characters or fewer.');
const loginEmail = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'));
export const loginInput = z.object({ email: loginEmail, password: z.string().min(1, 'Enter your password.') });
export const userInput = z.object({ name: required('Name', 80), email: loginEmail, password, role: z.enum(['ADMIN', 'MEMBER']).default('MEMBER') });
export const userPatch = z.object({ role: z.enum(['ADMIN', 'MEMBER']).optional(), isActive: z.boolean().optional(), password: password.optional() });
export const passwordInput = z.object({ currentPassword: z.string().min(1, 'Enter your current password.'), newPassword: password });

/** Filters shared by the lists and the reports. Empty values are ignored. */
const blank = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());
export const filters = z.object({
  q: blank(z.string().trim().max(200)),
  clientId: blank(uuid),
  service: blank(service),
  source: blank(z.enum(EnquirySource)),
  priority: blank(z.enum(Priority)),
  status: blank(z.string().max(20)),
  from: blank(date),
  to: blank(date),
  overdue: blank(z.literal('true')),
  archived: blank(z.enum(['true', 'all'])),
});
export type Filters = z.infer<typeof filters>;
