import { useCallback, useEffect, useRef } from "react"
import { DatePicker } from "@/components/ui/date-picker"
import { Button } from "@/components/ui/button"
import { SearchInput } from "@/components/ui/search-input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useDebounced } from "@/components/shared"
import { localIso } from "@/lib/labels"
import type { useFilters } from "@/lib/hooks"

export interface FilterDef { key: string; label: string; options: { value: string; label: string }[] }
/** Stands for "no filter". Option values must not use it. */
const UNSET = "unset"
const toDate = (iso: string) => (iso ? new Date(`${iso}T00:00:00`) : undefined)

export function FilterBar({ filters, search, selects, dates }: { filters: ReturnType<typeof useFilters>; search?: string; selects: FilterDef[]; dates?: string }) {
  const { get, set } = filters
  const commit = useCallback((q: string) => set({ q }), [set])
  const [text, setText] = useDebounced(get("q"), commit)
  const box = useRef<HTMLInputElement>(null)
  const keys = [...(search ? ["q"] : []), ...selects.map((s) => s.key), ...(dates ? ["from", "to"] : []), "overdue"]
  const active = keys.some((k) => get(k))

  useEffect(() => {
    const focus = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target as HTMLElement).closest("input,textarea,[role=dialog]")) { e.preventDefault(); box.current?.focus() }
    }
    window.addEventListener("keydown", focus)
    return () => window.removeEventListener("keydown", focus)
  }, [])

  return (
    <div role="search" className="flex flex-wrap items-center gap-2">
      {search && (
        <div className="w-full sm:w-64">
          <SearchInput ref={box} type="search" aria-label={search} placeholder={search} className="h-10 rounded-full" value={text} onChange={(e) => setText(e.target.value)} onClear={() => setText("")} />
        </div>
      )}
      {selects.map((s) => (
        <Select key={s.key} value={get(s.key) || UNSET} onValueChange={(v) => set({ [s.key]: v === UNSET ? null : v })}>
          <SelectTrigger aria-label={s.label} className="w-[calc(50%-0.25rem)] gap-2 rounded-full text-sm whitespace-nowrap sm:w-auto"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={UNSET}>{s.label}</SelectItem>
            {s.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      ))}
      {dates && (["from", "to"] as const).map((k) => (
        <DatePicker key={k} label={`${dates} ${k}`} placeholder={`${dates} ${k}`} className="w-[calc(50%-0.25rem)] rounded-full whitespace-nowrap sm:w-auto" value={toDate(get(k))}
          disabledDays={k === "to" && get("from") ? { before: toDate(get("from"))! } : k === "from" && get("to") ? { after: toDate(get("to"))! } : undefined}
          onChange={(d) => set({ [k]: d ? localIso(d) : null })} />
      ))}
      {active && <Button variant="ghost" onClick={() => { setText(""); set(Object.fromEntries(keys.map((k) => [k, null]))) }}>Clear filters</Button>}
    </div>
  )
}
