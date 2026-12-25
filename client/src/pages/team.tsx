import { useQuery } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { toast } from "sonner"
import { FormDialog } from "@/components/form-dialog"
import { RecordTable } from "@/components/record-table"
import { Confirm, ErrorState, PageHeader, PageLoading } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { api } from "@/lib/api"
import { useAction, useAuth } from "@/lib/hooks"
import { formatDate } from "@/lib/labels"
import type { TeamUser } from "@/lib/types"

const ROLES = [{ value: "MEMBER", label: "Team member" }, { value: "ADMIN", label: "Admin" }]

export function TeamPage() {
  const { user } = useAuth()
  const { data, error, refetch } = useQuery({ queryKey: ["users"], queryFn: () => api.get<TeamUser[]>("/users") })
  const update = useAction(({ id, ...body }: { id: string; role?: string; isActive?: boolean }) => api.patch(`/users/${id}`, body), "Access updated")
  return (
    <>
      <PageHeader title="Team">
        <FormDialog title="Add team member" submitLabel="Add member" description="Share the password with them privately. They can change it after signing in."
          trigger={<Button><Plus className="size-4" />Add member</Button>}
          fields={[{ name: "name", label: "Name" }, { name: "email", label: "Email", type: "email" }, { name: "password", label: "Temporary password", type: "password", hint: "At least 8 characters.", autoComplete: "new-password" }, { name: "role", label: "Role", type: "select", options: ROLES, hint: "Admins can also manage the team, archive clients and delete records." }]}
          initial={{ role: "MEMBER" }} onSubmit={async (v) => { await api.post("/users", v); toast.success("Member added") }} />
      </PageHeader>
      {error ? <ErrorState error={error} retry={refetch} /> : !data ? <PageLoading /> : (
        <RecordTable rows={data} label="Team" columns={[
          { label: "Name", sort: (m) => m.name, cell: (m) => <div><p className="font-medium wrap-anywhere">{m.name}{m.id === user?.id && " (you)"}</p><p className="text-sm wrap-anywhere text-muted-foreground">{m.email}</p></div> },
          { label: "Role", cell: (m) => m.id === user?.id ? "Admin" : (
            <Select value={m.role} disabled={update.isPending} onValueChange={(role) => update.mutate({ id: m.id, role })}>
              <SelectTrigger aria-label={`Role of ${m.name}`} className="h-9 w-40 max-w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{ROLES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
            </Select>) },
          { label: "Access", cell: (m) => <Badge variant={m.isActive ? "low" : "secondary"}>{m.isActive ? "Active" : "Turned off"}</Badge> },
          { label: "Joined", sort: (m) => m.createdAt, cell: (m) => formatDate(m.createdAt) },
          { label: "Manage", cell: (m) => m.id === user?.id ? <span className="text-muted-foreground">Your own account</span> : <div className="flex flex-wrap gap-2"><ResetPassword member={m} />{m.isActive
            ? <Confirm title={`Turn off access for ${m.name}?`} description="They are signed out and cannot sign in. Their work stays, and you can turn access on again." action="Turn off access" onConfirm={() => update.mutate({ id: m.id, isActive: false })} trigger={<Button variant="outline" size="sm">Turn off</Button>} />
            : <Button variant="outline" size="sm" disabled={update.isPending} onClick={() => update.mutate({ id: m.id, isActive: true })}>Turn on</Button>}</div> },
        ]} />
      )}
    </>
  )
}

function ResetPassword({ member }: { member: TeamUser }) {
  return (
    <FormDialog title={`Reset password for ${member.name}`} submitLabel="Reset password" description="Their old password stops working. Share the new one with them privately."
      trigger={<Button variant="outline" size="sm">Reset password</Button>}
      fields={[{ name: "password", label: "New password", type: "password", hint: "At least 8 characters.", autoComplete: "new-password" }]}
      onSubmit={async (v) => { await api.patch(`/users/${member.id}`, v); toast.success("Password reset") }} />
  )
}
