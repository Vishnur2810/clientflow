import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Download, Loader2 } from "lucide-react"
import { Link } from "react-router"
import { toast } from "sonner"
import { FilterBar, type FilterDef } from "@/components/filters"
import { RecordTable } from "@/components/record-table"
import { ErrorState, PageHeader, PageLoading } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Empty } from "@/components/ui/empty"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api } from "@/lib/api"
import { useFilters } from "@/lib/hooks"
import { ENQUIRY_STATUS, options, PROJECT_STATUS, SERVICE, SOURCE } from "@/lib/labels"
import type { ClientRow, Report } from "@/lib/types"

const TYPES = [["projects", "Projects"], ["clients", "Clients"], ["enquiries", "Enquiries"]] as const
const DATES: Record<string, string> = { projects: "Deadline", clients: "Added", enquiries: "Received" }

export function ReportsPage() {
  const filters = useFilters()
  const type = TYPES.find(([t]) => t === filters.get("type"))?.[0] ?? "projects"
  const query = new URLSearchParams(filters.params)
  query.set("type", type)
  const search = query.toString()
  const { data, error, refetch } = useQuery({ queryKey: ["report", search], queryFn: () => api.get<Report>(`/reports?${search}`), placeholderData: (previous) => previous })
  const clients = useQuery({ queryKey: ["clients", "all"], queryFn: () => api.get<ClientRow[]>("/clients?archived=all") })
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState("")

  const report = data?.type === type ? data : undefined
  const rows = report?.rows ?? []
  // A row that was filtered out must not be exported.
  const selected = rows.filter((r) => picked.has(r.id))
  const everyRow = rows.length > 0 && selected.length === rows.length

  const toggle = (id: string) => setPicked((s) => { const next = new Set(s); if (!next.delete(id)) next.add(id); return next })
  const download = async (format: "csv" | "pdf") => {
    setBusy(format)
    const params = new URLSearchParams(query)
    params.set("format", format)
    if (selected.length) params.set("ids", selected.map((r) => r.id).join(","))
    await api.download(`/reports/export?${params}`, `clientflow-${type}.${format}`).then(() => toast.success(`${format.toUpperCase()} downloaded`), (e: Error) => toast.error(e.message))
    setBusy("")
  }

  const service: FilterDef = { key: "service", label: "All services", options: options(SERVICE) }
  const client: FilterDef = { key: "clientId", label: "All clients", options: (clients.data ?? []).map((c) => ({ value: c.id, label: c.companyName })) }
  const selects: Record<string, FilterDef[]> = {
    projects: [client, { key: "status", label: "All statuses", options: options(PROJECT_STATUS) }, service],
    enquiries: [client, { key: "status", label: "All statuses", options: options(ENQUIRY_STATUS) }, service, { key: "source", label: "All sources", options: options(SOURCE) }],
    clients: [client, service, { key: "archived", label: "Active and archived", options: [{ value: "true", label: "Archived only" }] }],
  }

  return (
    <Tabs value={type} onValueChange={(t) => { setPicked(new Set()); filters.set({ type: t, status: null, source: null, archived: null }) }} className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Reports">
        {(["csv", "pdf"] as const).map((f) => (
          <Button key={f} variant={f === "pdf" ? "default" : "outline"} disabled={Boolean(busy) || !rows.length} onClick={() => download(f)}>
            {busy === f ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}{f.toUpperCase()}
          </Button>
        ))}
      </PageHeader>
      <TabsList className="self-start">{TYPES.map(([value, label]) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}</TabsList>
      <TabsContent value={type} className="mt-0 flex min-w-0 flex-col gap-6">
        <FilterBar key={type} filters={filters} selects={selects[type]} dates={DATES[type]} />
        {error ? <ErrorState error={error} retry={refetch} /> : !report ? <PageLoading /> : (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              {report.summary.map(([label, value]) => <div key={label} className="rounded-xl bg-tint-1 px-5 py-4 first:bg-feature first:text-feature-foreground sm:min-w-40"><dt className="text-sm">{label}</dt><dd className="font-heading text-2xl font-semibold tabular-nums">{value}</dd></div>)}
            </dl>
            {rows.length ? (
              <div className="flex flex-col gap-3">
                <p role="status" className="text-sm text-muted-foreground">{selected.length ? `The download will have ${selected.length} selected of ${rows.length}.` : `The download will have all ${rows.length}. Select rows to export only those.`}</p>
                <RecordTable<Report["rows"][number]> key={type} rows={rows} label={report.title}
                  lead={{ head: <Checkbox aria-label="Select all" checked={everyRow} onCheckedChange={() => setPicked(everyRow ? new Set() : new Set(rows.map((r) => r.id)))} />, cell: (r) => <Checkbox aria-label={`Select ${r.cells[0]}`} checked={picked.has(r.id)} onCheckedChange={() => toggle(r.id)} /> }}
                  columns={report.columns.map((label, i) => ({ label, className: ["Start", "Deadline", "Received", "Phone"].includes(label) ? "whitespace-nowrap" : undefined, cell: (r) => i ? r.cells[i] || <span className="text-muted-foreground">Not added</span> : <Link to={`/${type}/${r.id}`} className="font-medium wrap-anywhere hover:text-primary hover:underline">{r.cells[0]}</Link> }))} />
              </div>
            ) : <Empty title="Nothing to report" description="No records match these filters." />}
          </>
        )}
      </TabsContent>
    </Tabs>
  )
}
