import { Plus } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Link, useParams } from "react-router"
import { FilterBar } from "@/components/filters"
import { FollowUpList } from "@/components/follow-up-list"
import { ClientForm, EnquiryForm, FollowUpForm, ProjectForm } from "@/components/record-forms"
import { RecordTable } from "@/components/record-table"
import { Confirm, DueDate, ErrorState, Facts, Monogram, PageHeader, PageLoading, ProjectProgress, SampleBadge, Section, StatusBadge } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty } from "@/components/ui/empty"
import { api } from "@/lib/api"
import { useAction, useAuth, useFilters } from "@/lib/hooks"
import { formatDate, options, plural, SERVICE } from "@/lib/labels"
import type { ClientDetail, ClientRow } from "@/lib/types"

const addButton = <Button><Plus className="size-4" />Add client</Button>

export function ClientsPage() {
  const filters = useFilters()
  const search = filters.params.toString()
  const { data, error, refetch } = useQuery({ queryKey: ["clients", search], queryFn: () => api.get<ClientRow[]>(`/clients?${search}`), placeholderData: (previous) => previous })
  return (
    <>
      <PageHeader title="Clients"><ClientForm trigger={addButton} /></PageHeader>
      <FilterBar filters={filters} search="Search clients" selects={[
        { key: "service", label: "All services", options: options(SERVICE) },
        { key: "archived", label: "Active clients", options: [{ value: "true", label: "Archived clients" }, { value: "all", label: "Active and archived" }] },
      ]} />
      {error ? <ErrorState error={error} retry={refetch} /> : !data ? <PageLoading /> : data.length ? (
        <>
          <p role="status" className="-mb-3 text-sm text-muted-foreground">{plural(data.length, "client")}</p>
          <RecordTable rows={data} label="Clients" columns={[
            { label: "Company", sort: (c) => c.companyName, cell: (c) => (
              <div className="flex min-w-0 items-center gap-3"><Monogram name={c.companyName} />
                <div className="min-w-0"><Link to={`/clients/${c.id}`} className="font-medium wrap-anywhere hover:text-primary hover:underline">{c.companyName}</Link>{c.isSample && <> <SampleBadge /></>}{c.isArchived && <> <Badge variant="secondary">Archived</Badge></>}<p className="text-sm text-muted-foreground">{c.contactName}</p></div></div>) },
            { label: "Phone", cell: (c) => c.phone ? <a href={`tel:${c.phone}`} className="whitespace-nowrap hover:underline">{c.phone}</a> : <span className="text-muted-foreground">Not added</span> },
            { label: "Services", cell: (c) => c.services.map((s) => SERVICE[s]).join(", ") || <span className="text-muted-foreground">Not added</span> },
            { label: "Projects", sort: (c) => c.projectCount, cell: (c) => <span className="whitespace-nowrap">{c.projectCount ? `${c.activeProjects} active of ${c.projectCount}` : "None"}</span> },
            { label: "Next follow-up", sort: (c) => c.nextFollowUp ?? "9999", cell: (c) => c.nextFollowUp ? <DueDate date={c.nextFollowUp} /> : <span className="text-muted-foreground">None</span> },
          ]} />
        </>
      ) : search ? <Empty title="No clients match" description="Change or clear the filters above." /> : <Empty title="No clients yet" description="Add one here, or convert an enquiry and the client is created for you." action={<ClientForm trigger={addButton} />} />}
    </>
  )
}

export function ClientDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const { data: c, error, refetch } = useQuery({ queryKey: ["client", id], queryFn: () => api.get<ClientDetail>(`/clients/${id}`) })
  const archive = useAction((next: "archive" | "restore") => api.post(`/clients/${id}/${next}`), (_, next) => (next === "archive" ? "Client archived" : "Client restored"))
  if (error) return <ErrorState error={error} retry={refetch} />
  if (!c) return <PageLoading />
  const smallAdd = (label: string) => <Button variant="outline" size="sm"><Plus className="size-4" />{label}</Button>
  return (
    <>
      <PageHeader title={c.companyName} sample={c.isSample} back={{ to: "/clients", label: "Clients" }} meta={<>{c.isArchived && <Badge variant="secondary">Archived</Badge>}<span>Client since {formatDate(c.createdAt)}</span></>}>
        {user?.role === "ADMIN" && (c.isArchived ? <Button variant="outline" disabled={archive.isPending} onClick={() => archive.mutate("restore")}>Restore client</Button> : (
          <Confirm title={`Archive ${c.companyName}?`} description="The client leaves the active list. Its projects and history stay, and you can restore it at any time." action="Archive client" onConfirm={() => archive.mutate("archive")} trigger={<Button variant="outline">Archive</Button>} />))}
        <ClientForm client={c} trigger={<Button variant={c.isArchived ? "outline" : "default"}>Edit client</Button>} />
      </PageHeader>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <Section title="Projects" action={!c.isArchived && <ProjectForm clientId={c.id} trigger={smallAdd("Add project")} />}>
            {c.projects.length ? (
              <ul className="flex flex-col divide-y">
                {c.projects.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 py-4 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1 basis-48"><Link to={`/projects/${p.id}`} className="font-medium wrap-anywhere hover:text-primary hover:underline">{p.title}</Link>
                      <p className="text-sm text-muted-foreground">{SERVICE[p.service]}, due {formatDate(p.deadline)}{p.isOverdue && <span className="font-medium text-destructive"> (overdue)</span>}</p></div>
                    <ProjectProgress project={p} className="w-36" />
                    <StatusBadge status={p.status} />
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">No projects yet.</p>}
          </Section>
          <Section title="Follow-ups" action={<FollowUpForm link={{ clientId: c.id }} trigger={smallAdd("Add follow-up")} />}>
            {c.followUps.length ? <FollowUpList items={c.followUps} /> : <p className="text-sm text-muted-foreground">No follow-ups yet.</p>}
          </Section>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Section title="Contact details">
            <Facts items={[
              ["Contact", c.contactName], ["Phone", c.phone && <a className="hover:underline" href={`tel:${c.phone}`}>{c.phone}</a>],
              ["Email", c.email && <a className="hover:underline" href={`mailto:${c.email}`}>{c.email}</a>],
              ["Website", c.website && <a className="text-primary hover:underline" href={c.website} target="_blank" rel="noreferrer">{c.website.replace(/^https?:\/\//, "")}</a>],
            ]} />
            <div className="text-sm"><p className="text-muted-foreground">Services</p><p className="mt-0.5">{c.services.map((s) => SERVICE[s]).join(", ") || "Not added"}</p></div>
            <div className="text-sm"><p className="text-muted-foreground">Service requirements</p><p className="mt-0.5 wrap-anywhere whitespace-pre-line">{c.serviceRequirements || "Not added"}</p></div>
          </Section>
          <Section title="Enquiries" action={!c.isArchived && <EnquiryForm client={c} trigger={smallAdd("Add enquiry")} />}>
            {c.enquiries.length ? (
              <ul className="flex flex-col divide-y">
                {c.enquiries.map((e) => <li key={e.id} className="flex items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0"><div><Link to={`/enquiries/${e.id}`} className="font-medium hover:text-primary hover:underline">{SERVICE[e.service]}</Link><p className="text-muted-foreground">{formatDate(e.receivedOn)}</p></div><StatusBadge status={e.status} /></li>)}
              </ul>
            ) : <p className="text-sm text-muted-foreground">No enquiries linked to this client.</p>}
          </Section>
        </div>
      </div>
    </>
  )
}
