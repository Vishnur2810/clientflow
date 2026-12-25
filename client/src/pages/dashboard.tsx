import { useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, Check, Flag, FolderKanban, ListTodo, Plus } from "lucide-react"
import { Link } from "react-router"
import { Gauge, MiniBars, MiniLine, MiniRing, MonthBars, OutcomeRing, StageHeat } from "@/components/charts"
import { EnquiryForm } from "@/components/record-forms"
import { DueDate, ErrorState, PageHeader, PageLoading, Section } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api } from "@/lib/api"
import { useAction } from "@/lib/hooks"
import { formatMoment, plural } from "@/lib/labels"
import type { Dashboard, FollowUp } from "@/lib/types"
import { cn } from "@/lib/utils"

const ICON = { project: FolderKanban, milestone: Flag, task: ListTodo }
const LIST = 5
const more = "inline-flex min-h-11 items-center text-sm sm:min-h-9 font-medium text-primary hover:underline"
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0)

export default function DashboardPage() {
  const [span, setSpan] = useState("6")
  const { data: d, error, refetch } = useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/dashboard") })
  if (error) return <ErrorState error={error} retry={refetch} />
  if (!d) return <PageLoading />
  const { totals: t, projects: p } = d
  const months = d.months.slice(-Number(span))
  const recent = d.months.slice(-6)
  const thisMonth = recent[recent.length - 1]
  const average = (months.reduce((n, m) => n + m.received, 0) / months.length).toFixed(1)
  const onTime = t.activeProjects - t.overdueProjects
  return (
    <>
      <PageHeader title="Dashboard" sample={d.overdueProjects.some((x) => x.isSample) && "Includes sample data"}>
        <Button variant="outline" asChild><Link to="/reports">Open reports</Link></Button>
        <EnquiryForm trigger={<Button><Plus className="size-4" />Add enquiry</Button>} />
      </PageHeader>

      <ul aria-label="Totals" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Active projects" value={t.activeProjects} note={`${p.IN_PROGRESS ?? 0} in progress`} to="/projects?view=list&status=ACTIVE" link="View active" className="border-transparent bg-feature text-feature-foreground" picture={<MiniBars wide values={[p.PLANNING ?? 0, p.UNDER_REVIEW ?? 0, p.IN_PROGRESS ?? 0]} />} />
        <Stat label="New enquiries" value={t.newEnquiries} note={`${thisMonth.received} received this month`} to="/enquiries?status=NEW" link="View new" className="bg-card" picture={<MiniLine values={recent.map((m) => m.received)} />} />
        <Stat label="Clients" value={t.clients} note={`${t.clientsWithWork} with active projects`} to="/clients" link="View clients" className="border-transparent bg-tint-1" picture={<MiniRing share={percent(t.clientsWithWork, t.clients)} />} />
        <Stat label="Completed projects" value={t.completedProjects} note={`${thisMonth.completed} this month`} to="/projects?view=list&status=COMPLETED" link="View completed" className="border-transparent bg-tint-2" picture={<MiniBars values={recent.map((m) => m.completed)} />} />
      </ul>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(20rem,1fr)_2fr]">
        <section className="flex flex-col gap-4 rounded-xl bg-feature p-5 text-feature-foreground">
          <h2 className="text-lg font-semibold">Projects on schedule</h2>
          <Gauge share={percent(onTime, t.activeProjects)}>
            <p className="text-4xl leading-none font-semibold tracking-tight tabular-nums">{percent(onTime, t.activeProjects)}%</p>
            <p className="mt-1 text-sm">{onTime} of {t.activeProjects} active</p>
          </Gauge>
          <p className="mt-auto text-center text-sm">{!t.activeProjects ? "No projects are active right now." : t.overdueProjects ? `${plural(t.overdueProjects, "project")} passed the deadline.` : "Every active project is within its deadline."}</p>
          {t.overdueProjects > 0 && <Link to="/projects?view=list&overdue=true" className="mx-auto inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold underline decoration-white/50 underline-offset-4 hover:decoration-white">View overdue projects<ArrowRight className="size-4" /></Link>}
        </section>
        <Tabs value={span} onValueChange={setSpan} className="grid min-w-0"><Section title="Enquiries each month" note={`${average} a month on average`} action={
          <TabsList aria-label="Months shown"><TabsTrigger value="6">6 months</TabsTrigger><TabsTrigger value="12">12 months</TabsTrigger></TabsList>
        }><TabsContent value={span} className="mt-0"><MonthBars months={months} /></TabsContent></Section></Tabs>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <FollowUps data={d} />
        <Deadlines data={d} />
        <Section title="Recent activity" className="lg:col-span-2 xl:col-span-1">
          {d.activity.length ? <ul className="flex flex-col gap-3 text-sm">{d.activity.slice(0, LIST).map((a) => <li key={a.id} className="wrap-anywhere"><span className="font-medium">{a.user?.name ?? "Former member"}</span> {a.summary}<span className="block text-xs text-muted-foreground">{formatMoment(a.createdAt)}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">Changes your team makes will show here.</p>}
        </Section>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Section title="Projects by service and stage"><StageHeat stages={d.stages} /></Section>
        <Section title="Enquiry outcomes" note={`${Object.values(d.enquiries).reduce((a, b) => a + b, 0)} in total`}><OutcomeRing enquiries={d.enquiries} /></Section>
      </div>
    </>
  )
}

function Stat({ label, value, note, to, link, picture, className }: { label: string; value: number; note: string; to: string; link: string; picture: ReactNode; className: string }) {
  return (
    <li className={cn("flex flex-col rounded-xl border p-4 sm:p-5", className)}>
      <h2 className="text-sm font-medium tracking-normal">{label}</h2>
      <div className="mt-1 flex items-end justify-between gap-3">
        <div className="min-w-0"><p className="text-4xl font-semibold tracking-tight tabular-nums">{value}</p><p className="mt-1 text-sm">{note}</p></div>
        <span className="hidden sm:block">{picture}</span>
      </div>
      <div className="mt-auto pt-4"><div className="border-t border-dashed border-current/25 pt-3"><Link to={to} className="inline-flex min-h-6 items-center text-sm font-medium underline decoration-current/40 underline-offset-4 hover:decoration-current">{link}</Link></div></div>
    </li>
  )
}

function FollowUps({ data: d }: { data: Dashboard }) {
  const done = useAction((f: FollowUp) => api.patch(`/follow-ups/${f.id}`, { isDone: true }), "Follow-up done")
  return (
    <Section title={d.totals.dueFollowUps ? `${plural(d.totals.dueFollowUps, "follow-up")} due` : "No follow-ups due"} action={<Link className={more} to="/follow-ups">View all</Link>}>
      {d.dueFollowUps.length ? <ul className="flex flex-col divide-y">
        {d.dueFollowUps.slice(0, LIST).map((f) => {
          const company = (f.enquiry ?? f.client)?.companyName
          return (
            <li key={f.id} className="flex items-center gap-3 py-3 text-sm first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1"><Link to={f.enquiry ? `/enquiries/${f.enquiry.id}` : `/clients/${f.client?.id}`} className="font-medium wrap-anywhere hover:text-primary hover:underline">{company}</Link><p className="wrap-anywhere text-muted-foreground">{f.nextAction ?? f.notes}</p></div>
              <DueDate date={f.dueOn} className="shrink-0 text-right" />
              <Button variant="outline" size="icon-sm" aria-label={`Mark the ${company} follow-up as done`} title="Mark done" disabled={done.isPending} onClick={() => done.mutate(f)}><Check className="size-4" /></Button>
            </li>
          )
        })}
      </ul> : <p className="text-sm text-muted-foreground">You are up to date.</p>}
    </Section>
  )
}

/** Late projects first, then what is due in the next 30 days. */
function Deadlines({ data: d }: { data: Dashboard }) {
  const rows = [...d.overdueProjects.map((p) => ({ kind: "project" as const, id: p.id, projectId: p.id, title: p.title, detail: p.client.companyName, dueOn: p.deadline })), ...d.upcoming].slice(0, LIST)
  return (
    <Section title="Deadlines" action={<Link className={more} to="/projects?view=list&status=ACTIVE">View all</Link>}>
      {rows.length ? <ul className="flex flex-col divide-y">
        {rows.map((u) => {
          const Icon = ICON[u.kind]
          return (
            <li key={u.kind + u.id}><Link to={`/projects/${u.projectId}`} className="group flex items-start gap-3 py-2.5 text-sm">
              <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1"><span className="font-medium wrap-anywhere group-hover:underline">{u.title}</span><span className="block wrap-anywhere text-muted-foreground">{u.detail}</span></span>
              <DueDate date={u.dueOn} className="shrink-0 text-right" />
            </Link></li>
          )
        })}
      </ul> : <p className="text-sm text-muted-foreground">No deadlines in the next 30 days.</p>}
    </Section>
  )
}
