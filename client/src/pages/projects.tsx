import { useState } from "react"
import { DndContext, DragOverlay, MouseSensor, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { Link } from "react-router"
import { toast } from "sonner"
import { FilterBar } from "@/components/filters"
import { ProjectForm, useClients } from "@/components/record-forms"
import { RecordTable } from "@/components/record-table"
import { DueDate, ErrorState, PageHeader, PageLoading, PriorityBadge, ProjectProgress, StatusBadge } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { Empty } from "@/components/ui/empty"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api } from "@/lib/api"
import { useFilters } from "@/lib/hooks"
import { formatDate, options, plural, PRIORITY, PROJECT_STATUS, SERVICE } from "@/lib/labels"
import type { Project, ProjectStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

const STAGES = Object.keys(PROJECT_STATUS) as ProjectStatus[]
const RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 }

/** Moves the card at once, and puts it back if the server refuses. */
function useMove() {
  const client = useQueryClient()
  const move = useMutation({
    mutationFn: ({ project, status }: { project: Project; status: ProjectStatus; undo?: boolean }) => api.patch(`/projects/${project.id}/status`, { status }),
    onMutate: async ({ project, status }) => {
      await client.cancelQueries({ queryKey: ["projects"] })
      const before = client.getQueriesData<Project[]>({ queryKey: ["projects"] })
      client.setQueriesData<Project[]>({ queryKey: ["projects"] }, (list) => list?.map((p) => (p.id === project.id ? { ...p, status } : p)))
      return before
    },
    onError: (error, _input, before) => { before?.forEach(([key, data]) => client.setQueryData(key, data)); toast.error(error.message) },
    onSuccess: (_data, { project, status, undo }) => {
      if (undo) return
      toast.success(`${project.title} moved to ${PROJECT_STATUS[status]}`, { action: { label: "Undo", onClick: () => move.mutate({ project, status: project.status, undo: true }) } })
    },
    onSettled: () => client.invalidateQueries(),
  })
  return (project: Project, status: ProjectStatus) => { if (project.status !== status) move.mutate({ project, status }) }
}

export function ProjectsPage() {
  const filters = useFilters()
  const { get, set } = filters
  const view = get("view") === "list" ? "list" : "board"
  const clients = useClients()
  const query = new URLSearchParams(filters.params)
  query.delete("view")
  if (view === "board") query.delete("status") // the columns already are the statuses
  const search = query.toString()
  const { data, error, refetch } = useQuery({ queryKey: ["projects", search], queryFn: () => api.get<Project[]>(`/projects?${search}`), placeholderData: (previous) => previous })
  const add = <ProjectForm trigger={<Button><Plus className="size-4" />Add project</Button>} />

  return (
    <Tabs value={view} onValueChange={(v) => set({ view: v === "list" ? "list" : null, status: null })} className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Projects" sample={data?.some((p) => p.isSample) && "Includes sample data"}>
        <TabsList><TabsTrigger value="board">Board</TabsTrigger><TabsTrigger value="list">List</TabsTrigger></TabsList>
        {add}
      </PageHeader>
      <FilterBar filters={filters} search="Search projects" dates="Deadline" selects={[
        ...(view === "list" ? [{ key: "status", label: "All statuses", options: [{ value: "ACTIVE", label: "All active" }, ...options(PROJECT_STATUS)] }] : []),
        { key: "clientId", label: "All clients", options: (clients.data ?? []).map((c) => ({ value: c.id, label: c.companyName })) },
        { key: "service", label: "All services", options: options(SERVICE) },
        { key: "priority", label: "All priorities", options: options(PRIORITY) },
        { key: "overdue", label: "Any deadline", options: [{ value: "true", label: "Overdue only" }] },
      ]} />
      <TabsContent value={view} className="mt-0 flex min-w-0 flex-col gap-3">
        {error ? <ErrorState error={error} retry={refetch} /> : !data ? <PageLoading /> : !data.length ? (
          search ? <Empty title="No projects match" description="Change or clear the filters above." /> : <Empty title="No projects yet" description="Add one here, or convert a confirmed enquiry." action={add} />
        ) : view === "board" ? <Board projects={data} /> : (
          <>
            <p role="status" className="text-sm text-muted-foreground">{plural(data.length, "project")}</p>
            <RecordTable rows={data} label="Projects" columns={[
              { label: "Project", sort: (p) => p.title, cell: (p) => <div className="min-w-0"><Link to={`/projects/${p.id}`} className="font-medium wrap-anywhere hover:text-primary hover:underline">{p.title}</Link><p className="text-sm text-muted-foreground">{p.client.companyName}</p></div> },
              { label: "Service", sort: (p) => SERVICE[p.service], cell: (p) => SERVICE[p.service] },
              { label: "Status", sort: (p) => STAGES.indexOf(p.status), cell: (p) => <StatusBadge status={p.status} /> },
              { label: "Priority", sort: (p) => RANK[p.priority], cell: (p) => PRIORITY[p.priority] },
              { label: "Deadline", sort: (p) => p.deadline, cell: (p) => <DueDate date={p.deadline} muted={p.status === "COMPLETED" || p.status === "ON_HOLD"} /> },
              { label: "Progress", sort: (p) => p.progress, cell: (p) => <ProjectProgress project={p} /> },
            ]} />
          </>
        )}
      </TabsContent>
    </Tabs>
  )
}

function Board({ projects }: { projects: Project[] }) {
  const [dragged, setDragged] = useState<Project | null>(null)
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }))
  const move = useMove()
  return (
    <DndContext sensors={sensors} accessibility={{ screenReaderInstructions: { draggable: "Use the status menu on the card to move this project." } }}
      onDragStart={({ active }) => setDragged(projects.find((p) => p.id === active.id) ?? null)}
      onDragCancel={() => setDragged(null)}
      onDragEnd={({ over }) => { if (dragged && over) move(dragged, over.id as ProjectStatus); setDragged(null) }}>
      <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 md:-mx-8 md:scroll-px-8 md:px-8 min-[1280px]:mx-0 min-[1280px]:grid min-[1280px]:grid-cols-5 min-[1280px]:overflow-visible min-[1280px]:px-0">
        {STAGES.map((stage) => <Lane key={stage} stage={stage} projects={projects.filter((p) => p.status === stage)} move={move} />)}
      </div>
      <DragOverlay dropAnimation={null}>{dragged && <ProjectCard project={dragged} className="rotate-2 shadow-[var(--shadow-float)]" />}</DragOverlay>
    </DndContext>
  )
}

function Lane({ stage, projects, move }: { stage: ProjectStatus; projects: Project[]; move: (p: Project, s: ProjectStatus) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage })
  return (
    <section ref={setNodeRef} aria-label={PROJECT_STATUS[stage]} className={cn("flex w-[17rem] shrink-0 snap-start flex-col gap-3 rounded-xl bg-tint-1/70 p-3 transition-colors min-[1280px]:w-auto min-[1280px]:min-w-0", isOver && "bg-accent ring-2 ring-primary")}>
      <h2 className="flex items-center justify-between px-1 text-base font-semibold">{PROJECT_STATUS[stage]}<span className="text-sm text-muted-foreground tabular-nums">{projects.length}</span></h2>
      {projects.map((p) => <DraggableCard key={p.id} project={p} move={move} />)}
      {!projects.length && <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">No projects</p>}
    </section>
  )
}

function DraggableCard({ project, move }: { project: Project; move: (p: Project, s: ProjectStatus) => void }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: project.id })
  return <div ref={setNodeRef} {...listeners} className={cn("cursor-grab", isDragging && "opacity-40")}><ProjectCard project={project} move={move} /></div>
}

function ProjectCard({ project: p, move, className }: { project: Project; move?: (p: Project, s: ProjectStatus) => void; className?: string }) {
  return (
    <article className={cn("flex flex-col gap-3 rounded-lg border bg-card p-3 transition-colors hover:border-tint-3", className)}>
      <div className="min-w-0">
        <Link to={`/projects/${p.id}`} draggable={false} className="font-medium wrap-anywhere hover:text-primary hover:underline">{p.title}</Link>
        <p className="text-sm wrap-anywhere text-muted-foreground">{p.client.companyName}</p>
      </div>
      {p.priority === "HIGH" && <div className="flex"><PriorityBadge priority={p.priority} /></div>}
      <ProjectProgress project={p} />
      <p className="text-sm">{p.isOverdue ? <span className="font-medium text-destructive">Overdue since {formatDate(p.deadline)}</span> : <span className="text-muted-foreground">{p.completedAt ? `Completed ${formatDate(p.completedAt)}` : `Due ${formatDate(p.deadline)}`}</span>}</p>
      <div onMouseDown={(e) => e.stopPropagation()}>
        <Select value={p.status} onValueChange={(v) => move?.(p, v as ProjectStatus)}>
          <SelectTrigger aria-label={`Status of ${p.title}`} className="h-9 cursor-pointer rounded-full px-3.5"><SelectValue /></SelectTrigger>
          <SelectContent>{options(PROJECT_STATUS).map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
    </article>
  )
}
