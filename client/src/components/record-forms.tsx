import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router"
import { toast } from "sonner"
import { FormDialog, type FieldDef } from "@/components/form-dialog"
import { api } from "@/lib/api"
import { ENQUIRY_STATUS, options, PRIORITY, PROJECT_STATUS, SERVICE, SOURCE, todayIso } from "@/lib/labels"
import type { Client, ClientRow, Enquiry, EnquiryDetail, FollowUp, Project, ProjectDetail } from "@/lib/types"

const day = (iso?: string | null) => iso?.slice(0, 10) ?? ""
export const useClients = () => useQuery({ queryKey: ["clients", "options"], queryFn: () => api.get<ClientRow[]>("/clients") })

const contactFields: FieldDef[] = [
  { name: "companyName", label: "Company name", half: true },
  { name: "contactName", label: "Contact name", half: true },
  { name: "email", label: "Email", type: "email", optional: true, half: true },
  { name: "phone", label: "Phone", type: "tel", optional: true, half: true },
]

export function ClientForm({ client, trigger }: { client?: Client; trigger: ReactNode }) {
  const navigate = useNavigate()
  return (
    <FormDialog
      trigger={trigger} title={client ? "Edit client" : "Add client"} submitLabel={client ? "Save changes" : "Add client"}
      fields={[
        ...contactFields,
        { name: "website", label: "Website", optional: true },
        { name: "services", label: "Services needed", type: "checks", options: options(SERVICE), optional: true },
        { name: "serviceRequirements", label: "Service requirements", type: "textarea", optional: true },
      ]}
      initial={client && { companyName: client.companyName, contactName: client.contactName, email: client.email ?? "", phone: client.phone ?? "", website: client.website ?? "", services: client.services, serviceRequirements: client.serviceRequirements ?? "" }}
      onSubmit={async (values) => {
        if (client) await api.put(`/clients/${client.id}`, values)
        else navigate(`/clients/${(await api.post<Client>("/clients", values)).id}`)
        toast.success(client ? "Client saved" : "Client added")
      }}
    />
  )
}

/** Only an enquiry's own fields, ready to send back with one of them changed. */
export const enquiryBody = (e: Enquiry) => ({
  companyName: e.companyName, contactName: e.contactName, email: e.email, phone: e.phone, service: e.service, source: e.source, status: e.status, details: e.details, receivedOn: day(e.receivedOn),
})
/** Confirmed is left out: an enquiry is confirmed by turning it into a project. */
export const OPEN_STATUSES = options(ENQUIRY_STATUS).filter((o) => o.value !== "CONFIRMED")

export function EnquiryForm({ enquiry, client, trigger }: { enquiry?: EnquiryDetail; client?: Client; trigger: ReactNode }) {
  const navigate = useNavigate()
  const fixedStatus = enquiry?.status === "CONFIRMED"
  const initial = enquiry ? enquiryBody(enquiry) : { ...(client && { companyName: client.companyName, contactName: client.contactName, email: client.email, phone: client.phone }), status: "NEW", receivedOn: todayIso() }
  return (
    <FormDialog
      trigger={trigger} title={enquiry ? "Edit enquiry" : "Add enquiry"} submitLabel={enquiry ? "Save changes" : "Add enquiry"}
      fields={[
        ...contactFields,
        { name: "service", label: "Service", type: "select", options: options(SERVICE), half: true },
        { name: "source", label: "Source", type: "select", options: options(SOURCE), half: true },
        ...(fixedStatus ? [] : [{ name: "status", label: "Status", type: "select" as const, options: OPEN_STATUSES, half: true }]),
        { name: "receivedOn", label: "Received on", type: "date", half: true },
        { name: "details", label: "What they need", type: "textarea", optional: true },
      ]}
      initial={Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v ?? ""]))}
      onSubmit={async (values) => {
        if (enquiry) await api.put(`/enquiries/${enquiry.id}`, { ...values, ...(fixedStatus && { status: "CONFIRMED" }) })
        else navigate(`/enquiries/${(await api.post<Enquiry>("/enquiries", { ...values, clientId: client?.id })).id}`)
        toast.success(enquiry ? "Enquiry saved" : "Enquiry added")
      }}
    />
  )
}

const projectFields: FieldDef[] = [
  { name: "service", label: "Service", type: "select", options: options(SERVICE), half: true },
  { name: "priority", label: "Priority", type: "select", options: options(PRIORITY), half: true },
  { name: "startDate", label: "Start date", type: "date", half: true },
  { name: "deadline", label: "Deadline", type: "date", half: true },
  { name: "scope", label: "Scope", type: "textarea", optional: true, hint: "What is included in this project." },
  { name: "description", label: "Description", type: "textarea", optional: true },
]

export function ProjectForm({ project, clientId, trigger }: { project?: ProjectDetail; clientId?: string; trigger: ReactNode }) {
  const navigate = useNavigate()
  const clients = useClients()
  const choices = (clients.data ?? []).map((c) => ({ value: c.id, label: c.companyName }))
  // An archived client is not in the list, but its own project must still show it.
  if (project && !choices.some((c) => c.value === project.clientId)) choices.unshift({ value: project.clientId, label: project.client.companyName })
  return (
    <FormDialog
      trigger={trigger} title={project ? "Edit project" : "Add project"} submitLabel={project ? "Save changes" : "Add project"}
      fields={[
        { name: "title", label: "Project title" },
        { name: "clientId", label: "Client", type: "select", options: choices, half: true },
        { name: "status", label: "Status", type: "select", options: options(PROJECT_STATUS), half: true },
        ...projectFields,
      ]}
      initial={project
        ? { title: project.title, clientId: project.clientId, status: project.status, service: project.service, priority: project.priority, startDate: day(project.startDate), deadline: day(project.deadline), scope: project.scope ?? "", description: project.description ?? "" }
        : { clientId: clientId ?? "", status: "PLANNING", priority: "MEDIUM", startDate: todayIso() }}
      onSubmit={async (values) => {
        if (project) await api.put(`/projects/${project.id}`, values)
        else navigate(`/projects/${(await api.post<Project>("/projects", values)).id}`)
        toast.success(project ? "Project saved" : "Project added")
      }}
    />
  )
}

export function ConvertForm({ enquiry, trigger }: { enquiry: EnquiryDetail; trigger: ReactNode }) {
  const navigate = useNavigate()
  const match = enquiry.matchingClient
  return (
    <FormDialog
      trigger={trigger} title="Convert to project" submitLabel="Create project"
      description={enquiry.client ? `The project will be added to ${enquiry.client.companyName}.` : match ? `${match.companyName} is already a client.` : `${enquiry.companyName} will be added as a client, using the contact details from this enquiry.`}
      fields={[
        { name: "title", label: "Project title" },
        ...(match ? [{ name: "clientId", label: "Client", type: "select" as const, options: [{ value: match.id, label: `Use ${match.companyName}` }, { value: "new", label: "Add a new client" }] }] : []),
        ...projectFields,
      ]}
      initial={{ title: `${enquiry.companyName} ${{ WEBSITE: "website", UI_UX: "design", SOFTWARE: "software", AI: "AI solution" }[enquiry.service]}`, clientId: match?.id ?? "", service: enquiry.service, priority: "MEDIUM", startDate: todayIso(), scope: enquiry.details ?? "" }}
      onSubmit={async ({ clientId, ...values }) => {
        const project = await api.post<Project>(`/enquiries/${enquiry.id}/convert`, { ...values, clientId: clientId === "new" ? null : clientId })
        toast.success("Client and project are ready")
        navigate(`/projects/${project.id}`)
      }}
    />
  )
}

export function FollowUpForm({ followUp, link, trigger }: { followUp?: FollowUp; link?: { enquiryId: string } | { clientId: string }; trigger: ReactNode }) {
  const pick = !followUp && !link
  const clients = useQuery({ queryKey: ["clients", "options"], queryFn: () => api.get<ClientRow[]>("/clients"), enabled: pick })
  const enquiries = useQuery({ queryKey: ["enquiries", ""], queryFn: () => api.get<Enquiry[]>("/enquiries"), enabled: pick })
  const records = [
    ...(enquiries.data ?? []).filter((e) => !["CONFIRMED", "LOST"].includes(e.status)).map((e) => ({ value: `enquiryId:${e.id}`, label: `${e.companyName} (enquiry)` })),
    ...(clients.data ?? []).map((c) => ({ value: `clientId:${c.id}`, label: `${c.companyName} (client)` })),
  ]
  return (
    <FormDialog
      trigger={trigger} title={followUp ? "Edit follow-up" : "Add follow-up"} submitLabel={followUp ? "Save changes" : "Add follow-up"}
      fields={[
        ...(pick ? [{ name: "record", label: "Client or enquiry", type: "select" as const, options: records }] : []),
        { name: "dueOn", label: "Follow-up date", type: "date" },
        { name: "notes", label: "Discussion notes", type: "textarea" },
        { name: "nextAction", label: "Next action", optional: true },
      ]}
      initial={{ dueOn: followUp ? day(followUp.dueOn) : todayIso(), notes: followUp?.notes ?? "", nextAction: followUp?.nextAction ?? "" }}
      onSubmit={async ({ record, ...values }) => {
        const [key, id] = String(record ?? "").split(":")
        if (followUp) await api.patch(`/follow-ups/${followUp.id}`, values)
        else await api.post("/follow-ups", { ...values, ...(link ?? { [key]: id }) })
        toast.success(followUp ? "Follow-up saved" : "Follow-up added")
      }}
    />
  )
}
