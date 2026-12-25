import { Check, Pencil, Trash2, Undo2 } from "lucide-react"
import { Link } from "react-router"
import { FollowUpForm } from "@/components/record-forms"
import { Confirm, DueDate } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api"
import { useAction } from "@/lib/hooks"
import type { FollowUp } from "@/lib/types"

export function FollowUpList({ items }: { items: FollowUp[] }) {
  const toggle = useAction((f: FollowUp) => api.patch(`/follow-ups/${f.id}`, { isDone: !f.isDone }), (_, f) => (f.isDone ? "Follow-up reopened" : "Follow-up done"))
  const remove = useAction((id: string) => api.delete(`/follow-ups/${id}`), "Follow-up deleted")
  return (
    <ul className="flex flex-col divide-y">
      {items.map((f) => {
        const target = f.enquiry ? { to: `/enquiries/${f.enquiry.id}`, name: f.enquiry.companyName, kind: "Enquiry" } : f.client ? { to: `/clients/${f.client.id}`, name: f.client.companyName, kind: "Client" } : null
        return (
          <li key={f.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:gap-5">
            <DueDate date={f.dueOn} muted={f.isDone} className="w-28 shrink-0 text-sm" />
            <div className="min-w-0 flex-1 text-sm">
              {target && <p><Link to={target.to} className="font-medium wrap-anywhere hover:text-primary hover:underline">{target.name}</Link> <span className="text-muted-foreground">({target.kind.toLowerCase()})</span></p>}
              {f.nextAction && <p className="font-medium wrap-anywhere">{target ? <span className="font-normal">{f.nextAction}</span> : f.nextAction}</p>}
              <p className="mt-1 max-w-prose wrap-anywhere whitespace-pre-line text-muted-foreground">{f.notes}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button variant="outline" size="sm" disabled={toggle.isPending} onClick={() => toggle.mutate(f)}>{f.isDone ? <><Undo2 className="size-4" />Reopen</> : <><Check className="size-4" />Mark done</>}</Button>
              <FollowUpForm followUp={f} trigger={<Button variant="ghost" size="icon-sm" aria-label="Edit follow-up"><Pencil className="size-4" /></Button>} />
              <Confirm title="Delete this follow-up?" description="Its notes will be removed for everyone. This cannot be undone." action="Delete follow-up" onConfirm={() => remove.mutate(f.id)}
                trigger={<Button variant="ghost" size="icon-sm" aria-label="Delete follow-up"><Trash2 className="size-4" /></Button>} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
