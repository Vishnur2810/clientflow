import { Plus } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { FollowUpList } from "@/components/follow-up-list"
import { FollowUpForm } from "@/components/record-forms"
import { ErrorState, PageHeader, PageLoading, Section } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { Empty } from "@/components/ui/empty"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api } from "@/lib/api"
import { useFilters } from "@/lib/hooks"
import { daysUntil } from "@/lib/labels"
import type { FollowUp } from "@/lib/types"

export function FollowUpsPage() {
  const { get, set } = useFilters()
  const state = get("state") === "done" ? "done" : "open"
  const { data, error, refetch } = useQuery({ queryKey: ["follow-ups", state], queryFn: () => api.get<FollowUp[]>(`/follow-ups?state=${state}`) })
  const add = <FollowUpForm trigger={<Button><Plus className="size-4" />Add follow-up</Button>} />
  const groups = data && (state === "done" ? [{ title: "Done", items: data }] : [
    { title: "Late", items: data.filter((f) => daysUntil(f.dueOn) < 0) },
    { title: "Today", items: data.filter((f) => daysUntil(f.dueOn) === 0) },
    { title: "Coming up", items: data.filter((f) => daysUntil(f.dueOn) > 0) },
  ]).filter((g) => g.items.length)
  return (
    <>
      <PageHeader title="Follow-ups">{add}</PageHeader>
      <Tabs value={state} onValueChange={(v) => set({ state: v === "done" ? "done" : null })}>
        <TabsList><TabsTrigger value="open">To do</TabsTrigger><TabsTrigger value="done">Done</TabsTrigger></TabsList>
        <TabsContent value={state} className="mt-4 flex flex-col gap-6">
          {error ? <ErrorState error={error} retry={refetch} /> : !groups ? <PageLoading /> : groups.length ? groups.map((g) => <Section key={g.title} title={`${g.title} (${g.items.length})`}><FollowUpList items={g.items} /></Section>)
            : <Empty title={state === "done" ? "Nothing done yet" : "No follow-ups to do"} description={state === "done" ? "Follow-ups you mark as done are kept here." : "Add one to remember the next call or email."} action={state === "open" && add} />}
        </TabsContent>
      </Tabs>
    </>
  )
}
