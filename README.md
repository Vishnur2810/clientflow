# ClientFlow

ClientFlow tracks a small agency's work from the first enquiry to the finished project. It covers enquiries, follow-ups, clients, projects, tasks, files and reports. It was built for the BASIXERA TECH web development internship, assignment 01.

**Live demo:** https://clientflow-1knc.onrender.com. The demo account is filled in, so select **Sign in**. The first visit can take about a minute while the free server wakes up.

![Dashboard](docs/dashboard.png)

## What it does

- **Enquiries:** record each enquiry with its service, source and status. **Convert** turns a won enquiry into a client and a project in one step.
- **Follow-ups:** note what was discussed and when to call next. Late ones come first.
- **Clients:** one page per client with contacts, projects, enquiries, follow-ups and activity. Archived clients can be restored.
- **Projects:** drag projects between Planning, In progress, Under review, Completed and On hold. Each project has tasks, milestones, a progress figure and files up to 5 MB.
- **Reports:** filter projects, clients or enquiries and download them as CSV or PDF.
- **Dashboard:** every figure and chart is worked out from the database on request.
- **Roles:** team members do the daily work. Admins also manage the team, archive clients and delete records.

| Projects | Reports |
| --- | --- |
| ![Projects board](docs/projects.png) | ![Reports](docs/reports.png) |

## Built with

React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query and Recharts on the frontend. Express 5, Prisma 6, PostgreSQL and JWT sign-in on the backend.

## Run it on your computer

You need Node.js 22.12 or newer and Docker. Without Docker, use any PostgreSQL database and put its address in `server/.env`.

```bash
docker compose up -d
```

```bash
cd server && cp .env.example .env && npm install && npm run db:deploy && npm run db:seed && npm run dev
```

In a second terminal:

```bash
cd client && npm install && npm run dev
```

Open http://localhost:5180. The sign-in page opens with the sample admin filled in, so select **Sign in**. To try the team member role, sign in as `meera@clientflow.test` or `arjun@clientflow.test`. All three use the password `clientflow-demo`.

Visitors share these accounts, so their passwords and access cannot be changed while `DEMO_LOGIN` is on.

The sample companies are invented and carry a **Sample** label. Seeding only runs on an empty database.

## Settings

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL address |
| `JWT_SECRET` | Signs the sign-in tokens. Use a long random value |
| `DEMO_LOGIN` | `true` fills in the sample admin on the sign-in page. Leave it out for private use |
| `DEMO_PASSWORD` | Password given to the sample accounts by the first seed |
| `APP_TIMEZONE` | Decides what "today" means for deadlines |
| `CORS_ORIGIN` | Needed only when the frontend is on another address |

## Tests

The tests run the API against the PostgreSQL database in the Docker container.

```bash
cd server && npm test
```

## Database

The schema is in [server/prisma/schema.prisma](server/prisma/schema.prisma) and its migration is in [server/prisma/migrations](server/prisma/migrations).

```mermaid
erDiagram
  Client ||--o{ Project : has
  Client ||--o{ Enquiry : sent
  Enquiry |o--o| Project : becomes
  Enquiry ||--o{ FollowUp : has
  Client ||--o{ FollowUp : has
  Project ||--o{ Task : has
  Project ||--o{ Document : has
  User |o--o{ Task : assigned
  User |o--o{ Activity : did
```

## Deploy on Render

1. Push this folder to a GitHub repository.
2. In Render choose **New**, then **Blueprint**, and select the repository. Render reads [render.yaml](render.yaml), which also turns on the demo sign-in.

One service runs the API and sends the built frontend. Migrations run each time it starts. The demo shares an existing Render database, `leadscope-demo-db`, and keeps its tables in a separate `clientflow` schema. To use another database, change its name in `render.yaml`. Uploaded files are stored in the database, so they survive a restart. Render's free database expires after a limited time and the free service sleeps when idle.

## Design credit

The layout follows the look of [Corbel sales dashboard](https://21st.dev/@codeandchill/components/corbel-sales-dashboard) by codeandchill (MIT), rebuilt in pink from its public preview.
