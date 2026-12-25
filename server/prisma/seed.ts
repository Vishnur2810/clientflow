/**
 * Fills an empty database with sample records. Every company here is invented and marked isSample.
 * It does nothing when accounts already exist, so it is safe to run on every deployment.
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import type { EnquirySource, EnquiryStatus, Priority, ProjectStatus, Service } from '@prisma/client';
import { prisma } from '../src/lib/prisma';
import { addDays, today } from '../src/lib/dates';

const day = (offset: number) => addDays(today(), offset);
const moment = (offset: number, hour = 6) => new Date(day(offset).getTime() + hour * 3_600_000);

async function main() {
  if (await prisma.user.count()) return console.log('Accounts already exist. Sample data was not added.');
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 8) throw new Error('Set DEMO_PASSWORD (8 characters or more) before seeding.');
  const passwordHash = await bcrypt.hash(password, 10);

  const [admin, meera, arjun] = await Promise.all([
    prisma.user.create({ data: { name: 'Admin User', email: 'admin@clientflow.test', role: 'ADMIN', passwordHash } }),
    prisma.user.create({ data: { name: 'Meera Nair', email: 'meera@clientflow.test', passwordHash } }),
    prisma.user.create({ data: { name: 'Arjun Das', email: 'arjun@clientflow.test', passwordHash } }),
  ]);

  const clientRows: [string, string, string, Service[], string, boolean?][] = [
    ['Marigold Bakehouse', 'Priya Raman', 'marigoldbakehouse', ['WEBSITE', 'UI_UX'], 'Online cake ordering with pickup slots and festival menus.'],
    ['Coastline Dental Care', 'Dr. Imran Khan', 'coastlinedental', ['WEBSITE'], 'Clinic website with appointment requests for two branches.'],
    ['Northwind Logistics', 'Kavya Menon', 'northwindlogistics', ['SOFTWARE', 'AI'], 'Dispatch dashboard and delivery time predictions.'],
    ['Banyan Learning Centre', 'Suresh Pillai', 'banyanlearning', ['SOFTWARE', 'UI_UX'], 'Student portal with timetable, fees and attendance.'],
    ['Saffron Threads', 'Ananya Iyer', 'saffronthreads', ['WEBSITE', 'UI_UX'], 'Boutique catalogue with enquiry on WhatsApp.'],
    ['Greenleaf Organics', 'Rahul Verma', 'greenleaforganics', ['AI', 'WEBSITE'], 'Product recommendations and a support chatbot.'],
    ['Harbour View Stays', 'Lakshmi Rao', 'harbourviewstays', ['UI_UX'], 'Redesign of the room booking journey.'],
    ['Pixel Fitness Studio', 'Vikram Shetty', 'pixelfitness', ['WEBSITE'], 'One-page site. The studio closed its city branch.', true],
  ];
  const clients: Awaited<ReturnType<typeof prisma.client.create>>[] = [];
  for (const [i, [companyName, contactName, domain, services, serviceRequirements, isArchived]] of clientRows.entries()) {
    clients.push(await prisma.client.create({
      data: {
        companyName, contactName, services, serviceRequirements, isSample: true, email: `hello@${domain}.example`, phone: `+91 90000 100${10 + i}`,
        website: `https://${domain}.example`, isArchived: Boolean(isArchived), archivedAt: isArchived ? moment(-20) : null, createdAt: moment(-170 + i * 18),
      },
    }));
  }

  const enquiry = (companyName: string, contactName: string, service: Service, source: EnquirySource, status: EnquiryStatus, received: number, details: string, clientId?: string) =>
    prisma.enquiry.create({
      data: { companyName, contactName, service, source, status, receivedOn: day(received), details, clientId, isSample: true, createdAt: moment(received), email: `contact@${companyName.toLowerCase().replace(/[^a-z]/g, '')}.example`, phone: `+91 90000 2${String(Math.abs(received)).padStart(4, '0')}` },
    });

  type TaskRow = [title: string, due: number, done: boolean, milestone?: boolean];
  // A project that starts later was still recorded in the past.
  const project = async (n: number, title: string, service: Service, status: ProjectStatus, priority: Priority, start: number, deadline: number, source: EnquirySource, scope: string, tasks: TaskRow[]) => {
    const c = clients[n];
    const from = await enquiry(c.companyName, c.contactName, service, source, 'CONFIRMED', start - 12, c.serviceRequirements ?? '', c.id);
    const recorded = Math.min(start, -3);
    const finished = status === 'COMPLETED' ? moment(deadline - 2) : null;
    const created = await prisma.project.create({
      data: {
        title, service, status, priority, scope, description: `${title} for ${c.companyName}. ${c.serviceRequirements}`, startDate: day(start), deadline: day(deadline),
        completedAt: finished, clientId: c.id, enquiryId: from.id, isSample: true, createdAt: moment(recorded),
        tasks: { create: tasks.map(([name, due, isDone, isMilestone = false], i) => ({ title: name, dueOn: day(due), isDone, isMilestone, doneAt: isDone ? moment(due) : null, assigneeId: [admin, meera, arjun][i % 3].id, createdAt: moment(recorded, i) })) },
      },
    });
    await prisma.activity.create({ data: { summary: `created project ${title}`, userId: admin.id, projectId: created.id, clientId: c.id, createdAt: moment(recorded) } });
    if (finished) await prisma.activity.create({ data: { summary: `moved ${title} to Completed`, userId: meera.id, projectId: created.id, clientId: c.id, createdAt: finished } });
    return created;
  };

  const bakery = await project(0, 'Online ordering website', 'WEBSITE', 'IN_PROGRESS', 'HIGH', -34, 9, 'REFERRAL', 'Menu, cart, pickup slots, UPI payment and admin order list.', [
    ['Confirm menu and pickup rules', -30, true], ['Approve home and product page designs', -22, true, true], ['Build menu and cart', -9, true], ['Connect UPI payment', 2, false], ['Test orders with the shop team', 6, false], ['Go live', 9, false, true]]);
  await project(1, 'Clinic website', 'WEBSITE', 'UNDER_REVIEW', 'MEDIUM', -48, 4, 'WEBSITE_FORM', 'Eight pages, appointment form and two branch maps.', [
    ['Collect doctor profiles', -42, true], ['Design sign-off', -30, true, true], ['Build all eight pages', -12, true], ['Clinic reviews the content', 1, false], ['Launch', 4, false, true]]);
  const dispatch = await project(2, 'Dispatch dashboard', 'SOFTWARE', 'IN_PROGRESS', 'HIGH', -62, -5, 'REFERRAL', 'Live vehicle list, route status and daily export.', [
    ['Map the dispatch workflow', -55, true], ['Vehicle list screen', -32, true], ['Route status updates', -8, false], ['Pilot with one depot', -5, false, true]]);
  await project(2, 'Delivery time predictions', 'AI', 'PLANNING', 'MEDIUM', 6, 58, 'EMAIL', 'Model trained on 12 months of delivery records.', [['Get delivery history', 12, false], ['Agree accuracy target', 16, false, true]]);
  await project(3, 'Student portal', 'SOFTWARE', 'IN_PROGRESS', 'MEDIUM', -20, 26, 'PHONE', 'Timetable, attendance and fee receipts for 600 students.', [
    ['Portal wireframes', -14, true, true], ['Timetable module', -2, true], ['Attendance module', 10, false], ['Fee receipts', 18, false], ['Parent login test', 24, false]]);
  await project(4, 'Boutique catalogue', 'WEBSITE', 'COMPLETED', 'LOW', -96, -58, 'SOCIAL_MEDIA', 'Catalogue of 80 items with WhatsApp enquiry.', [['Photograph the collection', -84, true], ['Build the catalogue', -70, true], ['Handover', -60, true, true]]);
  await project(4, 'Brand style guide', 'UI_UX', 'COMPLETED', 'LOW', -52, -24, 'EMAIL', 'Logo rules, colours, type and social templates.', [['Explore directions', -44, true], ['Final guide', -26, true, true]]);
  await project(5, 'Support chatbot', 'AI', 'ON_HOLD', 'MEDIUM', -40, 14, 'WEBSITE_FORM', 'Answers order and delivery questions in English and Tamil.', [['Collect common questions', -30, true], ['Write answers', -15, false], ['Test with support team', 8, false, true]]);
  await project(6, 'Booking journey redesign', 'UI_UX', 'UNDER_REVIEW', 'HIGH', -28, -2, 'REFERRAL', 'Room search to payment, on phone and desktop.', [['Interview five guests', -22, true], ['Prototype', -10, true, true], ['Final screens approved', -2, false, true]]);
  await project(7, 'Studio landing page', 'WEBSITE', 'COMPLETED', 'LOW', -140, -118, 'WALK_IN', 'Single page with class timings.', [['Build the page', -124, true], ['Launch', -119, true, true]]);

  const open = [
    await enquiry('Riverstone Architects', 'Neha Kapoor', 'WEBSITE', 'WEBSITE_FORM', 'NEW', -1, 'Portfolio website for 25 completed projects, with a careers page.'),
    await enquiry('Bluebird Preschool', 'Farah Ali', 'SOFTWARE', 'REFERRAL', 'NEW', -2, 'Wants an app for parents to see daily activity photos.'),
    await enquiry('Copper Kettle Cafe', 'Dev Malhotra', 'UI_UX', 'SOCIAL_MEDIA', 'NEW', 0, 'QR menu that is easier to read on phones.'),
    await enquiry('Trident Motors', 'Sanjay Kulkarni', 'AI', 'PHONE', 'CONTACTED', -8, 'Interested in a chatbot that books service appointments.'),
    await enquiry('Lotus Physiotherapy', 'Dr. Asha George', 'WEBSITE', 'WALK_IN', 'CONTACTED', -11, 'Simple website with online booking. Budget to be confirmed.'),
    await enquiry('Evergreen Realty', 'Mohan Reddy', 'SOFTWARE', 'EMAIL', 'PROPOSAL_SENT', -16, 'Property listing and site visit tracker for 12 agents.'),
    await enquiry('Marigold Bakehouse', 'Priya Raman', 'AI', 'EMAIL', 'PROPOSAL_SENT', -6, 'Predict daily bread demand to reduce waste.', clients[0].id),
    await enquiry('Summit Sports', 'Ritika Bose', 'WEBSITE', 'WEBSITE_FORM', 'LOST', -37, 'Chose a ready-made store because of the timeline.'),
    await enquiry('Quill Stationers', 'Ajay Thomas', 'UI_UX', 'SOCIAL_MEDIA', 'LOST', -75, 'Project postponed to next year.'),
  ];

  const followUp = (dueOn: number, notes: string, nextAction: string, link: { enquiryId: string } | { clientId: string }, isDone = false) =>
    prisma.followUp.create({ data: { dueOn: day(dueOn), notes, nextAction, isDone, doneAt: isDone ? moment(dueOn, 8) : null, createdById: meera.id, createdAt: moment(dueOn - 4), ...link } });
  await followUp(-2, 'Asked for a price range for a service booking chatbot. Has 3 service centres.', 'Call Sanjay with two package options', { enquiryId: open[3].id });
  await followUp(0, 'Proposal sent for 12 agent accounts. He wants to compare with one other company.', 'Ask if he has questions on the proposal', { enquiryId: open[5].id });
  await followUp(2, 'Wants to see clinic websites we have built.', 'Send Coastline Dental preview link', { enquiryId: open[4].id });
  await followUp(3, 'Shop team is free after 4 pm for testing.', 'Book the order testing session', { clientId: clients[0].id });
  await followUp(7, 'Paused until their new support manager joins.', 'Check the joining date and restart plan', { clientId: clients[5].id });
  await followUp(-9, 'Walked through the first version of the vehicle list. Drivers liked it.', 'Share the pilot plan', { clientId: clients[2].id }, true);
  await followUp(-14, 'Discussed module order. Attendance comes before fees.', 'Update the task list', { clientId: clients[3].id }, true);

  const brief = Buffer.from('ClientFlow sample document\n\nMarigold Bakehouse: ordering website brief\n- 40 menu items in 6 groups\n- Pickup slots every 30 minutes, 9 am to 8 pm\n- UPI payment\n');
  await prisma.document.create({ data: { name: 'ordering-website-brief.txt', mimeType: 'text/plain', category: 'BRIEF', size: brief.length, data: new Uint8Array(brief), projectId: bakery.id, uploadedById: meera.id } });

  await prisma.activity.createMany({ data: [
    { summary: 'finished Build menu and cart', userId: arjun.id, projectId: bakery.id, createdAt: moment(-9, 9) },
    { summary: 'finished Vehicle list screen', userId: arjun.id, projectId: dispatch.id, createdAt: moment(-7, 5) },
    { summary: 'recorded an enquiry from Bluebird Preschool', userId: meera.id, createdAt: moment(-2, 5) },
    { summary: 'recorded an enquiry from Riverstone Architects', userId: meera.id, createdAt: moment(-1, 7) },
  ] });
  console.log('Sample data added. Sign in with admin@clientflow.test and your DEMO_PASSWORD.');
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
