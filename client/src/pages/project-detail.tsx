import { useRef, useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Download, FileText, Flag, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router"
import { toast } from "sonner"
import { FormDialog } from "@/components/form-dialog"
import { ProjectForm } from "@/components/record-forms"
import { Confirm, DueDate, ErrorState, Facts, PageHeader, PageLoading, PriorityBadge, Section } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { api } from "@/lib/api"
import { useAction, useAuth } from "@/lib/hooks"
import { CATEGORY, formatDate, formatMoment, options, PROJECT_STATUS, SERVICE } from "@/lib/labels"
import type { ProjectDetail, ProjectDocument, Task } from "@/lib/types"
import { cn } from "@/lib/utils"

export function ProjectDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: p, error, refetch } = useQuery({ queryKey: ["project", id], queryFn: () => api.get<ProjectDetail>(`/projects/${id}`) })
  const setStatus = useAction((status: string) => api.patch(`/projects/${id}/status`, { status }), "Status updated")
  const remove = useAction(async () => { await api.delete(`/projects/${id}`); navigate("/projects") }, "Project deleted")
  if (error) return <ErrorState error={error} retry={refetch} />
  if (!p) return <PageLoading />
  return (
    <>
      <PageHeader title={p.title} sample={p.isSample} back={{ to: "/projects", label: "Projects" }}
        meta={<><Link to={`/clients/${p.client.id}`} className="inline-flex min-h-11 items-center font-medium text-primary hover:underline sm:min-h-6">{p.client.companyName}</Link><PriorityBadge priority={p.priority} />
          <span className={cn(p.isOverdue && "font-medium text-destructive")}>{p.completedAt ? `Completed ${formatDate(p.completedAt)}` : `${p.isOverdue ? "Overdue since" : "Due"} ${formatDate(p.deadline)}`}</span></>}>
        <Select value={p.status} disabled={setStatus.isPending} onValueChange={(v) => setStatus.mutate(v)}>
          <SelectTrigger aria-label="Status" className="rounded-full w-40"><SelectValue /></SelectTrigger>
          <SelectContent>{options(PROJECT_STATUS).map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
        <ProjectForm project={p} trigger={<Button>Edit project</Button>} />
      </PageHeader>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <Tasks project={p} />
          <Files project={p} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Section title="Project details">
            <Facts items={[
              ["Service", SERVICE[p.service]], ["Contact", p.client.contactName], ["Start date", formatDate(p.startDate)], ["Deadline", formatDate(p.deadline)],
              ...(p.completedAt ? [["Completed", formatDate(p.completedAt)] as [string, ReactNode]] : []),
              ...(p.enquiry ? [["Came from", <Link key="e" className="text-primary hover:underline" to={`/enquiries/${p.enquiry.id}`}>Enquiry of {formatDate(p.enquiry.receivedOn)}</Link>] as [string, ReactNode]] : []),
            ]} />
            <div className="text-sm"><p className="text-muted-foreground">Scope</p><p className="mt-0.5 wrap-anywhere whitespace-pre-line">{p.scope || "Not added"}</p></div>
            <div className="text-sm"><p className="text-muted-foreground">Description</p><p className="mt-0.5 wrap-anywhere whitespace-pre-line">{p.description || "Not added"}</p></div>
            {user?.role === "ADMIN" && <Confirm title={`Delete ${p.title}?`} description="Its tasks and files will be removed too. This cannot be undone." action="Delete project" onConfirm={() => remove.mutate()} trigger={<Button variant="ghost" size="sm" className="w-fit text-destructive">Delete project</Button>} />}
          </Section>
          <Section title="Activity">
            {p.activities.length ? <ul className="flex flex-col gap-3 text-sm">{p.activities.map((a) => <li key={a.id} className="wrap-anywhere"><span className="font-medium">{a.user?.name ?? "Former member"}</span> {a.summary}<span className="block text-xs text-muted-foreground">{formatMoment(a.createdAt)}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">Nothing has happened yet.</p>}
          </Section>
        </div>
      </div>
    </>
  )
}

function TaskForm({ projectId, task, trigger }: { projectId: string; task?: Task; trigger: ReactNode }) {
  const team = useQuery({ queryKey: ["team"], queryFn: () => api.get<{ id: string; name: string }[]>("/team") })
  return (
    <FormDialog
      trigger={trigger} title={task ? "Edit task" : "Add task"} submitLabel={task ? "Save changes" : "Add task"}
      fields={[
        { name: "title", label: "Task name" },
        { name: "kind", label: "Type", type: "select", options: [{ value: "task", label: "Task" }, { value: "milestone", label: "Milestone" }], half: true },
        { name: "dueOn", label: "Due date", type: "date", optional: true, half: true },
        { name: "assigneeId", label: "Assigned to", type: "select", options: [{ value: "none", label: "No one" }, ...(team.data ?? []).map((m) => ({ value: m.id, label: m.name }))] },
      ]}
      initial={{ title: task?.title ?? "", kind: task?.isMilestone ? "milestone" : "task", dueOn: task?.dueOn?.slice(0, 10) ?? "", assigneeId: task?.assigneeId ?? "none" }}
      onSubmit={async ({ kind, assigneeId, ...values }) => {
        const body = { ...values, isMilestone: kind === "milestone", assigneeId: assigneeId === "none" ? null : assigneeId }
        await (task ? api.patch(`/tasks/${task.id}`, body) : api.post(`/projects/${projectId}/tasks`, body))
        toast.success(task ? "Task saved" : "Task added")
      }}
    />
  )
}

function Tasks({ project: p }: { project: ProjectDetail }) {
  const toggle = useAction((t: Task) => api.patch(`/tasks/${t.id}`, { isDone: !t.isDone }))
  const remove = useAction((id: string) => api.delete(`/tasks/${id}`), "Task deleted")
  return (
    <Section title="Tasks and milestones" action={<TaskForm projectId={p.id} trigger={<Button variant="outline" size="sm"><Plus className="size-4" />Add task</Button>} />}>
      <div className="flex items-center gap-4">
        <span className="font-heading text-3xl font-semibold tabular-nums">{p.progress}%</span>
        <div className="flex-1"><p className="mb-1.5 text-sm text-muted-foreground">{p.taskTotal ? `${p.taskDone} of ${p.taskTotal} done` : "Add tasks to track progress"}</p><Progress value={p.progress} aria-label="Project progress" className="h-2" /></div>
      </div>
      {p.tasks.length > 0 && (
        <ul className="flex flex-col divide-y border-t">
          {p.tasks.map((t) => (
            <li key={t.id} className="flex items-start gap-3 py-3 last:pb-0">
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-sm">
                <Checkbox className="mt-0.5" checked={t.isDone} onCheckedChange={() => toggle.mutate(t)} />
                <span className="min-w-0">
                  <span className={cn("wrap-anywhere", t.isMilestone && "font-semibold", t.isDone && "text-muted-foreground line-through")}>{t.title}</span>
                  <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                    {t.isMilestone && <span className="inline-flex items-center gap-1 font-medium text-primary"><Flag className="size-3" />Milestone</span>}
                    <span>{t.assignee?.name ?? "Not assigned"}</span>
                  </span>
                </span>
              </label>
              {t.dueOn && <DueDate date={t.dueOn} muted={t.isDone} className="shrink-0 text-right text-sm" />}
              <div className="-my-1 flex shrink-0">
                <TaskForm projectId={p.id} task={t} trigger={<Button variant="ghost" size="icon-sm" aria-label={`Edit ${t.title}`}><Pencil className="size-4" /></Button>} />
                <Confirm title="Delete this task?" description={`${t.title} will be removed from the project.`} action="Delete task" onConfirm={() => remove.mutate(t.id)} trigger={<Button variant="ghost" size="icon-sm" aria-label={`Delete ${t.title}`}><Trash2 className="size-4" /></Button>} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

const MAX = 5 * 1024 * 1024
const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)

function Files({ project: p }: { project: ProjectDetail }) {
  const { user } = useAuth()
  const [category, setCategory] = useState("REFERENCE")
  const picker = useRef<HTMLInputElement>(null)
  const upload = useAction((file: File) => {
    if (file.size > MAX) throw new Error("This file is larger than 5 MB. Choose a smaller one.")
    const form = new FormData()
    form.append("category", category)
    form.append("file", file)
    return api.post(`/projects/${p.id}/documents`, form)
  }, "File uploaded")
  const remove = useAction((id: string) => api.delete(`/documents/${id}`), "File deleted")
  const download = (d: ProjectDocument) => api.download(`/documents/${d.id}/download`, d.name).catch((e: Error) => toast.error(e.message))
  return (
    <Section title="Files">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger aria-label="File type" className="rounded-full w-36"><SelectValue /></SelectTrigger>
          <SelectContent>{options(CATEGORY).map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
        <Button variant="outline" disabled={upload.isPending} onClick={() => picker.current?.click()}>{upload.isPending ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}Upload file</Button>
        <input ref={picker} type="file" hidden aria-label="Upload file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.zip,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
          onChange={(e) => { const file = e.target.files?.[0]; if (file) upload.mutate(file); e.target.value = "" }} />
        <p className="text-sm text-muted-foreground">PDF, image, Office, text or ZIP, up to 5 MB</p>
      </div>
      {p.documents.length > 0 && (
        <ul className="flex flex-col divide-y border-t">
          {p.documents.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-3 text-sm last:pb-0">
              <FileText className="size-5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1"><p className="font-medium wrap-anywhere">{d.name}</p><p className="text-xs text-muted-foreground">{CATEGORY[d.category]}, {size(d.size)}, added by {d.uploadedBy?.name ?? "a former member"}</p></div>
              <Button variant="ghost" size="icon-sm" aria-label={`Download ${d.name}`} onClick={() => download(d)}><Download className="size-4" /></Button>
              {(user?.role === "ADMIN" || d.uploadedById === user?.id) && <Confirm title="Delete this file?" description={`${d.name} will be removed for everyone. This cannot be undone.`} action="Delete file" onConfirm={() => remove.mutate(d.id)} trigger={<Button variant="ghost" size="icon-sm" aria-label={`Delete ${d.name}`}><Trash2 className="size-4" /></Button>} />}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
