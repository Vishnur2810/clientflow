import { Plus } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate, useParams } from "react-router"
import { FilterBar } from "@/components/filters"
import { FollowUpList } from "@/components/follow-up-list"
import { ConvertForm, enquiryBody, EnquiryForm, FollowUpForm, OPEN_STATUSES } from "@/components/record-forms"
import { RecordTable } from "@/components/record-table"
import { Confirm, DueDate, ErrorState, Facts, Monogram, PageHeader, PageLoading, SampleBadge, Section, StatusBadge } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { Empty } from "@/components/ui/empty"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { api } from "@/lib/api"
import { useAction, useAuth, useFilters } from "@/lib/hooks"
import { ENQUIRY_STATUS, formatDate, options, plural, SERVICE, SOURCE } from "@/lib/labels"
import type { EnquiryDetail, EnquiryRow } from "@/lib/types"

const addButton = <Button><Plus className="size-4" />Add enquiry</Button>

export function EnquiriesPage() {
  const filters = useFilters()
  const search = filters.params.toString()
  const { data, error, refetch } = useQuery({ queryKey: ["enquiries", search], queryFn: () => api.get<EnquiryRow[]>(`/enquiries?${search}`), placeholderData: (previous) => previous })
  return (
    <>
      <PageHeader title="Enquiries"><EnquiryForm trigger={addButton} /></PageHeader>
      <FilterBar filters={filters} search="Search enquiries" dates="Received" selects={[
        { key: "status", label: "All statuses", options: options(ENQUIRY_STATUS) },
        { key: "service", label: "All services", options: options(SERVICE) },
        { key: "source", label: "All sources", options: options(SOURCE) },
      ]} />
      {error ? <ErrorState error={error} retry={refetch} /> : !data ? <PageLoading /> : data.length ? (
        <>
          <p role="status" className="-mb-3 text-sm text-muted-foreground">{plural(data.length, "enquiry", "enquiries")}</p>
          <RecordTable rows={data} label="Enquiries" columns={[
            { label: "Company", sort: (e) => e.companyName, cell: (e) => (
              <div className="flex min-w-0 items-center gap-3"><Monogram name={e.companyName} />
                <div className="min-w-0"><Link to={`/enquiries/${e.id}`} className="font-medium wrap-anywhere hover:text-primary hover:underline">{e.companyName}</Link>{e.isSample && <> <SampleBadge /></>}<p className="text-sm text-muted-foreground">{e.contactName}</p></div></div>) },
            { label: "Service", sort: (e) => SERVICE[e.service], cell: (e) => SERVICE[e.service] },
            { label: "Source", sort: (e) => SOURCE[e.source], cell: (e) => SOURCE[e.source] },
            { label: "Status", sort: (e) => ENQUIRY_STATUS[e.status], cell: (e) => <StatusBadge status={e.status} /> },
            { label: "Received", sort: (e) => e.receivedOn, cell: (e) => <span className="whitespace-nowrap">{formatDate(e.receivedOn)}</span> },
            { label: "Next follow-up", sort: (e) => e.nextFollowUp?.dueOn ?? "9999", cell: (e) => e.nextFollowUp ? <DueDate date={e.nextFollowUp.dueOn} /> : <span className="text-muted-foreground">None</span> },
          ]} />
        </>
      ) : search ? <Empty title="No enquiries match" description="Change or clear the filters above." /> : <Empty title="No enquiries yet" description="Record the first one from a call, email or website form." action={<EnquiryForm trigger={addButton} />} />}
    </>
  )
}

export function EnquiryDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: e, error, refetch } = useQuery({ queryKey: ["enquiry", id], queryFn: () => api.get<EnquiryDetail>(`/enquiries/${id}`) })
  const setStatus = useAction((status: string) => api.put(`/enquiries/${id}`, { ...enquiryBody(e!), status }), "Status updated")
  const remove = useAction(async () => { await api.delete(`/enquiries/${id}`); navigate("/enquiries") }, "Enquiry deleted")
  if (error) return <ErrorState error={error} retry={refetch} />
  if (!e) return <PageLoading />
  return (
    <>
      <PageHeader title={e.companyName} sample={e.isSample} back={{ to: "/enquiries", label: "Enquiries" }} meta={<><StatusBadge status={e.status} /><span>Received {formatDate(e.receivedOn)}</span></>}>
        <EnquiryForm enquiry={e} trigger={<Button variant="outline">Edit</Button>} />
        {e.project ? <Button asChild><Link to={`/projects/${e.project.id}`}>Open project</Link></Button> : <ConvertForm enquiry={e} trigger={<Button>Convert to project</Button>} />}
      </PageHeader>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Section title="Follow-ups" action={<FollowUpForm link={{ enquiryId: e.id }} trigger={<Button variant="outline" size="sm"><Plus className="size-4" />Add follow-up</Button>} />}>
          {e.followUps.length ? <FollowUpList items={e.followUps} /> : <p className="text-sm text-muted-foreground">No follow-ups yet. Add one so this enquiry is not forgotten.</p>}
        </Section>
        <Section title="Enquiry details" action={!e.project && e.status !== "CONFIRMED" && (
          <Select value={e.status} onValueChange={(v) => setStatus.mutate(v)} disabled={setStatus.isPending}>
            <SelectTrigger aria-label="Status" className="rounded-full h-9 w-auto gap-2"><SelectValue /></SelectTrigger>
            <SelectContent>{OPEN_STATUSES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
          </Select>)}>
          <Facts items={[
            ["Contact", e.contactName], ["Phone", e.phone && <a className="hover:underline" href={`tel:${e.phone}`}>{e.phone}</a>],
            ["Email", e.email && <a className="hover:underline" href={`mailto:${e.email}`}>{e.email}</a>], ["Source", SOURCE[e.source]], ["Service", SERVICE[e.service]],
            ["Client", e.client ? <Link className="text-primary hover:underline" to={`/clients/${e.client.id}`}>{e.client.companyName}</Link> : <span className="text-muted-foreground">Not a client yet</span>],
          ]} />
          <div className="text-sm"><p className="text-muted-foreground">What they need</p><p className="mt-0.5 wrap-anywhere whitespace-pre-line">{e.details || "Not added"}</p></div>
          {user?.role === "ADMIN" && !e.project && <Confirm title="Delete this enquiry?" description={`The ${e.companyName} enquiry and its follow-ups will be removed. This cannot be undone.`} action="Delete enquiry" onConfirm={() => remove.mutate()} trigger={<Button variant="ghost" size="sm" className="w-fit text-destructive">Delete enquiry</Button>} />}
        </Section>
      </div>
    </>
  )
}
