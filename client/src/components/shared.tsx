import { useEffect, useRef, useState, type ReactNode } from "react"
import { Link } from "react-router"
import { ChevronLeft, CircleAlert } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { daysUntil, ENQUIRY_STATUS, formatDate, PRIORITY, PRIORITY_TONE, PROJECT_STATUS, relativeDay, STATUS_TONE } from "@/lib/labels"
import type { EnquiryStatus, Priority, Project, ProjectStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

export function PageHeader({ title, sample, children, back, meta }: { title: string; sample?: boolean | string; children?: ReactNode; back?: { to: string; label: string }; meta?: ReactNode }) {
  useEffect(() => { document.title = `${title} | ClientFlow` }, [title])
  return (
    <header className="flex flex-col gap-2">
      {back && <Link to={back.to} className="-ml-1 inline-flex min-h-6 w-fit items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" />{back.label}</Link>}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="min-w-0 text-3xl leading-tight font-semibold wrap-anywhere">{title}</h1>
            {sample && <Badge variant="outline" size="sm">{sample === true ? "Sample" : sample}</Badge>}
          </div>
          {meta && <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{meta}</div>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </header>
  )
}

export const SampleBadge = () => <Badge variant="outline" size="sm">Sample</Badge>
export const StatusBadge = ({ status }: { status: EnquiryStatus | ProjectStatus }) => <Badge variant={STATUS_TONE[status]} className="shrink-0 whitespace-nowrap">{{ ...ENQUIRY_STATUS, ...PROJECT_STATUS }[status]}</Badge>
export const PriorityBadge = ({ priority }: { priority: Priority }) => <Badge variant={PRIORITY_TONE[priority]} className="shrink-0 whitespace-nowrap">{PRIORITY[priority]} priority</Badge>

/** One titled block of a page. */
export function Section({ title, note, action, children, className }: { title: string; note?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("flex min-w-0 flex-col gap-4 rounded-xl p-5", className)}>
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3"><h2 className="text-lg font-semibold">{title}</h2>{note && <p className="text-sm text-muted-foreground">{note}</p>}</div>
        {action}
      </div>
      {children}
    </Card>
  )
}

/** A tinted tile of initials, so companies can be told apart while scanning. */
export function Monogram({ name }: { name: string }) {
  const initials = name.split(/\s+/).filter((w) => /^[a-z0-9]/i.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase()
  return <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-tint-1 text-xs font-semibold text-accent-foreground">{initials || "?"}</span>
}

/** A date with how near it is. Late dates carry the word "late" as well as the colour. */
export function DueDate({ date, muted, className }: { date: string; muted?: boolean; className?: string }) {
  const days = daysUntil(date)
  return (
    <span className={cn("inline-flex flex-col whitespace-nowrap", className)}>
      <span>{formatDate(date)}</span>
      {!muted && <span className={cn("text-xs", days < 0 ? "font-medium text-destructive" : days <= 3 ? "font-medium text-[color:var(--label-medium-ink,oklch(0.48_0.11_70))]" : "text-muted-foreground")}>{relativeDay(date)}</span>}
    </span>
  )
}

export function ProjectProgress({ project, className }: { project: Pick<Project, "progress" | "taskDone" | "taskTotal">; className?: string }) {
  return (
    <div className={cn("flex min-w-28 flex-col gap-1.5", className)}>
      <div className="flex justify-between gap-2 text-xs text-muted-foreground">
        <span>{project.taskTotal ? `${project.taskDone} of ${project.taskTotal} tasks` : "No tasks yet"}</span>
        <span className="font-medium text-foreground tabular-nums">{project.progress}%</span>
      </div>
      <Progress value={project.progress} aria-label="Progress" className="h-1.5" />
    </div>
  )
}

export function ErrorState({ error, retry }: { error: Error; retry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border bg-card p-5">
      <p className="flex items-start gap-2 text-sm"><CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />{error.message}</p>
      <Button variant="outline" size="sm" onClick={retry ?? (() => location.reload())}>Try again</Button>
    </div>
  )
}

export function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-12 w-full" />
      <div className="flex flex-col gap-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
    </div>
  )
}

export function Confirm({ trigger, title, description, action, onConfirm }: { trigger: ReactNode; title: string; description: string; action: string; onConfirm: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%-2rem)] rounded-xl bg-card">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Label and value pairs. Empty values say so instead of leaving a gap. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 wrap-anywhere whitespace-pre-line">{value || <span className="text-muted-foreground">Not added</span>}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Waits for a pause in typing before the list is searched. */
export function useDebounced(value: string, commit: (value: string) => void) {
  const [text, setText] = useState(value)
  const sent = useRef(value)
  useEffect(() => {
    if (value !== sent.current) { sent.current = value; setText(value) }
  }, [value])
  useEffect(() => {
    if (text === sent.current) return
    const timer = setTimeout(() => { sent.current = text; commit(text) }, 250)
    return () => clearTimeout(timer)
  }, [text, commit])
  return [text, setText] as const
}
