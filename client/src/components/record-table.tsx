import { useState, useSyncExternalStore, type ReactNode } from "react"
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

export interface Column<T> {
  label: string
  cell: (row: T) => ReactNode
  /** Gives the value to sort by. Leave out for columns that cannot be sorted. */
  sort?: (row: T) => string | number
  className?: string
}

const query = "(max-width: 1099px)"
const subscribe = (notify: () => void) => {
  const media = window.matchMedia(query)
  media.addEventListener("change", notify)
  return () => media.removeEventListener("change", notify)
}
/** True when a full table does not fit on the screen. */
export const useCompact = () => useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)

const PAGE = 20

/** A sortable, paged table. On narrow screens each row becomes a card: first column as its title, the rest as labelled lines. */
export function RecordTable<T extends { id: string }>({ rows, columns, label, lead }: { rows: T[]; columns: Column<T>[]; label: string; lead?: { head: ReactNode; cell: (row: T) => ReactNode } }) {
  const compact = useCompact()
  const [sort, setSort] = useState<{ index: number; down: boolean } | null>(null)
  const [page, setPage] = useState(0)

  const by = sort && columns[sort.index]?.sort
  const sorted = by ? [...rows].sort((a, b) => {
    const [x, y] = [by(a), by(b)]
    return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * (sort.down ? -1 : 1)
  }) : rows
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const current = Math.min(page, pages - 1)
  const shown = sorted.slice(current * PAGE, (current + 1) * PAGE)
  const toggle = (index: number) => setSort((s) => (s?.index !== index ? { index, down: false } : s.down ? null : { index, down: true }))

  return (
    <div className="flex flex-col gap-3">
      {compact ? (
        <ul aria-label={label} className="flex flex-col gap-3">
          {shown.map((row) => (
            <li key={row.id} className="flex gap-3 rounded-xl border bg-card p-4">
              {lead && <div className="pt-0.5">{lead.cell(row)}</div>}
              <div className="min-w-0 flex-1">
                {columns[0].cell(row)}
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  {columns.slice(1).map((c) => <div key={c.label} className="min-w-0"><dt className="text-xs text-muted-foreground">{c.label}</dt><dd className="mt-1 wrap-anywhere">{c.cell(row)}</dd></div>)}
                </dl>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table aria-label={label}>
            <TableHeader>
              <TableRow className="bg-secondary/60 hover:bg-secondary/60">
                {lead && <TableHead className="w-11 pl-4">{lead.head}</TableHead>}
                {columns.map((c, i) => (
                  <TableHead key={c.label} className={cn("h-11 whitespace-nowrap", c.className)} aria-sort={sort?.index === i ? (sort.down ? "descending" : "ascending") : undefined}>
                    {c.sort ? (
                      <button type="button" onClick={() => toggle(i)} className="-ml-1.5 inline-flex h-8 items-center gap-1 rounded-md px-1.5 hover:bg-accent hover:text-foreground">
                        {c.label}
                        {sort?.index !== i ? <ChevronsUpDown className="size-3.5 opacity-60" /> : sort.down ? <ArrowDown className="size-3.5" /> : <ArrowUp className="size-3.5" />}
                      </button>
                    ) : c.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((row) => (
                <TableRow key={row.id} className="hover:bg-accent/40">
                  {lead && <TableCell className="py-3 pl-4">{lead.cell(row)}</TableCell>}
                  {columns.map((c) => <TableCell key={c.label} className={cn("py-3", c.className)}>{c.cell(row)}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {pages > 1 && (
        <nav aria-label={`${label} pages`} className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>{current * PAGE + 1} to {Math.min(rows.length, (current + 1) * PAGE)} of {rows.length}</span>
          <span className="flex gap-2">
            <Button variant="outline" size="sm" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={current === pages - 1} onClick={() => setPage(current + 1)}>Next</Button>
          </span>
        </nav>
      )}
    </div>
  )
}
