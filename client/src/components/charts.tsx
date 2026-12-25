import type { CSSProperties, ReactNode } from "react"
import { Link } from "react-router"
import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart"
import { ENQUIRY_STATUS, plural, PROJECT_STATUS, SERVICE } from "@/lib/labels"
import type { Dashboard, EnquiryStatus, ProjectStatus, Service } from "@/lib/types"
import { cn } from "@/lib/utils"

type Month = Dashboard["months"][number]
const monthName = (key: string, long = false) => new Date(`${key}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: long ? "long" : "short", ...(long && { year: "numeric" as const }), timeZone: "UTC" })

/* Small pictures beside each headline figure. The text next to them says the same thing. */
export function MiniBars({ values, wide }: { values: number[]; wide?: boolean }) {
  const top = Math.max(1, ...values)
  return <span aria-hidden className="flex h-11 items-end gap-1">{values.map((v, i) => <span key={i} className={cn("flex h-full items-end overflow-hidden rounded-full bg-current/15", wide ? "w-3" : "w-1.5")}><span className="w-full rounded-full bg-current" style={{ height: `${(v / top) * 100}%`, opacity: i === values.length - 1 ? 1 : 0.6 }} /></span>)}</span>
}
export function MiniLine({ values }: { values: number[] }) {
  const top = Math.max(1, ...values)
  const points = values.map((v, i) => [4 + (i / Math.max(1, values.length - 1)) * 82, 38 - (v / top) * 32])
  const [x, y] = points[points.length - 1]
  return <svg aria-hidden viewBox="0 0 92 44" className="h-11 w-23 text-primary"><polyline points={points.join(" ")} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /><circle cx={x} cy={y} r="3.500" fill="var(--card)" stroke="currentColor" strokeWidth="2" /></svg>
}
export function MiniRing({ share }: { share: number }) {
  return (
    <span aria-hidden className="relative flex size-12 items-center justify-center text-xs font-semibold tabular-nums">
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90"><circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeOpacity=".15" strokeWidth="5" />{share > 0 && <circle cx="24" cy="24" r="20" fill="none" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round" pathLength="100" strokeDasharray={`${share} 100`} />}</svg>
      {share}%
    </span>
  )
}

/** A half dial from 0 to 100 percent. */
export function Gauge({ share, children }: { share: number; children: ReactNode }) {
  const at = (angle: number, r: number) => [140 - r * Math.cos(angle), 138 - r * Math.sin(angle)]
  const [kx, ky] = at((share / 100) * Math.PI, 92)
  return (
    <div className="relative mx-auto w-full max-w-72">
      <svg aria-hidden viewBox="0 0 280 152" className="w-full">
        <defs><linearGradient id="gauge"><stop offset="0" stopColor="white" stopOpacity=".45" /><stop offset="1" stopColor="white" /></linearGradient></defs>
        {Array.from({ length: 31 }, (_, i) => {
          const angle = (i / 30) * Math.PI
          const [x1, y1] = at(angle, 114), [x2, y2] = at(angle, i % 5 ? 121 : 126)
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="white" strokeWidth="2" strokeLinecap="round" opacity={(i / 30) * 100 <= share ? 1 : 0.35} />
        })}
        <path d="M48 138a92 92 0 0 1 184 0" fill="none" stroke="white" strokeOpacity=".2" strokeWidth="16" strokeLinecap="round" />
        {share > 0 && <path d="M48 138a92 92 0 0 1 184 0" fill="none" stroke="url(#gauge)" strokeWidth="16" strokeLinecap="round" pathLength="100" strokeDasharray={`${share} 100`} />}
        <circle cx={kx} cy={ky} r="9" fill="var(--feature)" stroke="white" strokeWidth="5" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">{children}</div>
    </div>
  )
}

const received = { received: { label: "Received", color: "var(--feature)" } } satisfies ChartConfig
interface BarShape { x?: number; y?: number; width?: number; height?: number; index?: number }

/** Enquiries received each month. Past months are hatched and the current one is solid. */
export function MonthBars({ months }: { months: Month[] }) {
  const average = months.reduce((n, m) => n + m.received, 0) / months.length
  const last = months.length - 1
  return (
    <>
      <ChartContainer config={received} className="aspect-auto h-64 w-full">
        <BarChart accessibilityLayer data={months} margin={{ left: -28, right: 4, top: 12 }}>
          <defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--tint-1)" /><rect width="3" height="7" fill="var(--tint-3)" /></pattern></defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={10} interval={0} tickFormatter={(m: string) => monthName(m)} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
          <ChartTooltip cursor={false} content={({ active, payload }) => (active && payload?.[0] ? <MonthDetail month={payload[0].payload as Month} /> : null)} />
          <Bar dataKey="received" isAnimationActive={false} shape={({ x = 0, y = 0, width = 0, height = 0, index }: BarShape) => {
            const w = Math.min(28, width)
            return height > 0 ? <rect x={x + (width - w) / 2} y={y} width={w} height={height} rx={Math.min(w, height) / 2} fill={index === last ? "var(--feature)" : "url(#hatch)"} /> : <g />
          }} />
          {average > 0 && <ReferenceLine y={average} stroke="var(--foreground)" strokeOpacity={0.55} strokeDasharray="2 3" />}
        </BarChart>
      </ChartContainer>
      <ul className="sr-only">{months.map((m) => <li key={m.month}>{monthName(m.month, true)}: {m.received} received, {m.confirmed} confirmed, {m.lost} lost</li>)}</ul>
    </>
  )
}
function MonthDetail({ month: m }: { month: Month }) {
  return (
    <div className="min-w-36 rounded-lg bg-foreground p-3 text-xs text-background shadow-[var(--shadow-float)]">
      <p className="mb-1.5 font-semibold">{monthName(m.month, true)}</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1">{([["Received", m.received], ["Confirmed", m.confirmed], ["Still open", m.open], ["Lost", m.lost]] as const).map(([k, v]) => [<dt key={k} className="opacity-80">{k}</dt>, <dd key={`${k}v`} className="text-right font-semibold tabular-nums">{v}</dd>])}</dl>
    </div>
  )
}

const HEAT: CSSProperties[] = [
  { background: "var(--secondary)", color: "var(--muted-foreground)" },
  { background: "var(--tint-2)" },
  { background: "var(--tint-3)" },
  { background: "var(--primary)", color: "white" },
  { background: "oklch(0.5 0.2 0.5)", color: "white" },
]
/** Where the work sits: one row for each service, one column for each stage. */
export function StageHeat({ stages }: { stages: Dashboard["stages"] }) {
  const services = Object.keys(SERVICE) as Service[]
  const columns = Object.keys(PROJECT_STATUS) as ProjectStatus[]
  const count = (service: Service, status: ProjectStatus) => stages.find((s) => s.service === service && s.status === status)?.count ?? 0
  const top = Math.max(1, ...stages.map((s) => s.count))
  const row = "grid grid-cols-5 gap-1.5 md:grid-cols-[9.500rem_repeat(5,minmax(0,1fr))]"
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <div aria-hidden className={cn(row, "items-end text-center text-xs text-muted-foreground")}><span className="hidden md:block" />{columns.map((c) => <span key={c}>{PROJECT_STATUS[c]}</span>)}</div>
      {services.map((service) => (
        <div key={service} role="group" aria-label={SERVICE[service]} className={cn(row, "flex-1 items-stretch")}>
          <span className="col-span-full pt-1.5 text-sm md:col-span-1 md:flex md:items-center md:pt-0">{SERVICE[service]}</span>
          {columns.map((status) => {
            const n = count(service, status)
            const cell = "flex min-h-11 items-center justify-center rounded-lg text-sm font-semibold tabular-nums"
            const style = HEAT[n ? Math.max(1, Math.ceil((n / top) * 4)) : 0]
            return n
              ? <Link key={status} to={`/projects?view=list&service=${service}&status=${status}`} aria-label={`${PROJECT_STATUS[status]}: ${plural(n, "project")}`} style={style} className={cn(cell, "hover:ring-2 hover:ring-foreground/60")}>{n}</Link>
              : <span key={status} style={style} className={cn(cell, "font-normal")}><span aria-hidden>0</span><span className="sr-only">{PROJECT_STATUS[status]}: none</span></span>
          })}
        </div>
      ))}
    </div>
  )
}

const SLICE: Record<EnquiryStatus, string> = { CONFIRMED: "var(--feature)", PROPOSAL_SENT: "oklch(0.66 0.2 358)", CONTACTED: "var(--tint-3)", NEW: "var(--tint-2)", LOST: "oklch(0.62 0.02 355)" }
/** How every enquiry so far has turned out. */
export function OutcomeRing({ enquiries }: { enquiries: Dashboard["enquiries"] }) {
  const statuses = Object.keys(SLICE) as EnquiryStatus[]
  const total = statuses.reduce((n, s) => n + (enquiries[s] ?? 0), 0)
  const gap = 1.2
  let start = 0
  return (
    <div className="flex flex-1 flex-wrap items-center justify-center gap-x-8 gap-y-5">
      <ul className="flex min-w-44 flex-1 flex-col">
        {statuses.map((s) => (
          <li key={s}><Link to={`/enquiries?status=${s}`} className="group flex min-h-9 items-center gap-2.5 text-sm"><span aria-hidden className="size-2.5 rounded-sm" style={{ background: SLICE[s] }} /><span className="flex-1 group-hover:underline">{ENQUIRY_STATUS[s]}</span><span className="font-semibold tabular-nums">{enquiries[s] ?? 0}</span></Link></li>
        ))}
      </ul>
      <div className="relative flex size-44 items-center justify-center">
        <svg aria-hidden viewBox="0 0 176 176" className="absolute inset-0 -rotate-90">
          {!total && <circle cx="88" cy="88" r="74" fill="none" stroke="var(--secondary)" strokeWidth="22" />}
          {statuses.map((s) => {
            const share = total ? ((enquiries[s] ?? 0) / total) * 100 : 0
            const from = start
            start += share
            return share > 0 && <circle key={s} cx="88" cy="88" r="74" fill="none" stroke={SLICE[s]} strokeWidth="22" pathLength="100" strokeDasharray={`${share === 100 ? 100 : Math.max(0.5, share - gap)} 100`} strokeDashoffset={-from} />
          })}
        </svg>
        <p className="text-center"><span className="block text-3xl font-semibold tracking-tight tabular-nums">{total ? Math.round(((enquiries.CONFIRMED ?? 0) / total) * 100) : 0}%</span><span className="text-sm text-muted-foreground">confirmed</span></p>
      </div>
    </div>
  )
}
