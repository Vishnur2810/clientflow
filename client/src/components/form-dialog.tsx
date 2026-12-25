import { useRef, useState, type FormEvent, type ReactNode } from "react"
import { Loader2 } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DatePicker } from "@/components/ui/date-picker"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ApiError } from "@/lib/api"
import { localIso } from "@/lib/labels"
import { cn } from "@/lib/utils"

export type Values = Record<string, string | string[]>
export interface FieldDef {
  name: string
  label: string
  type?: "text" | "email" | "tel" | "password" | "textarea" | "select" | "date" | "checks"
  options?: { value: string; label: string }[]
  optional?: boolean
  half?: boolean
  hint?: string
  autoComplete?: string
}

interface Props {
  trigger: ReactNode
  title: string
  description?: string
  fields: FieldDef[]
  initial?: Values
  submitLabel: string
  /** Empty boxes arrive as null. Errors thrown here are shown beside their fields. */
  onSubmit: (values: Record<string, unknown>) => Promise<unknown>
}

export function FormDialog(props: Props) {
  const [open, setOpen] = useState(false)
  const dirty = useRef(false)
  return (
    <Dialog open={open} onOpenChange={(next) => { dirty.current = false; setOpen(next) }}>
      <DialogTrigger asChild>{props.trigger}</DialogTrigger>
      <DialogContent
        className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl flex-col gap-0 rounded-xl bg-card p-0"
        // A stray click outside must not throw away what was typed.
        onInteractOutside={(e) => { if (dirty.current) e.preventDefault() }}
        {...(!props.description && { "aria-describedby": undefined })}
      >
        <DialogHeader className="border-b p-5 pr-12 text-left">
          <DialogTitle className="text-xl leading-tight">{props.title}</DialogTitle>
          {props.description && <DialogDescription>{props.description}</DialogDescription>}
        </DialogHeader>
        <FormBody {...props} onDirty={() => { dirty.current = true }} close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function FormBody({ fields, initial, submitLabel, onSubmit, onDirty, close }: Props & { onDirty: () => void; close: () => void }) {
  const client = useQueryClient()
  const [values, setValues] = useState<Values>(() => Object.fromEntries(fields.map((f) => [f.name, initial?.[f.name] ?? (f.type === "checks" ? [] : "")])))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState("")
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)
  const form = useRef<HTMLFormElement>(null)

  const change = (name: string, value: string | string[]) => {
    onDirty()
    setValues((v) => ({ ...v, [name]: value }))
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([field]) => field !== name)))
  }

  const fail = (found: Record<string, string>, message: string) => {
    setErrors(found)
    const first = fields.find((f) => found[f.name])
    setFailure(first ? "" : message)
    if (first) requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`#field-${first.name}`)?.focus())
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy.current) return
    const missing = fields.filter((f) => !f.optional && f.type !== "checks" && !String(values[f.name]).trim())
    if (missing.length) return fail(Object.fromEntries(missing.map((f) => [f.name, f.type === "select" || f.type === "date" ? `Choose ${/^[aeiou]/i.test(f.label) ? "an" : "a"} ${f.label.toLowerCase()}.` : `${f.label} is required.`])), "")
    busy.current = true
    setSaving(true)
    setFailure("")
    try {
      await onSubmit(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === "" ? null : v])))
      void client.invalidateQueries()
      close()
    } catch (error) {
      const known = error instanceof ApiError ? error : new ApiError("Something went wrong. Try again.", 0)
      fail(known.fields, known.message)
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  return (
    <form ref={form} noValidate onSubmit={submit} className="flex min-h-0 flex-col">
      <div className="grid grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2">
        {fields.map((f) => {
          const id = `field-${f.name}`
          const value = values[f.name]
          const text = String(value)
          const invalid = Boolean(errors[f.name])
          return (
            <Field key={f.name} label={f.label} htmlFor={id} optional={f.optional} description={f.hint} error={errors[f.name]} className={cn("min-w-0", !f.half && "sm:col-span-2")}>
              {f.type === "textarea" ? (
                <Textarea id={id} aria-invalid={invalid} value={text} onChange={(e) => change(f.name, e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) form.current?.requestSubmit() }} />
              ) : f.type === "select" ? (
                <Select value={text} onValueChange={(v) => change(f.name, v)}>
                  <SelectTrigger id={id} aria-invalid={invalid} className="[&>span]:truncate"><SelectValue placeholder="Choose one" /></SelectTrigger>
                  <SelectContent>{f.options?.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                </Select>
              ) : f.type === "date" ? (
                <DatePicker id={id} invalid={invalid} value={text ? new Date(`${text}T00:00:00`) : undefined} onChange={(d) => change(f.name, d ? localIso(d) : "")} />
              ) : f.type === "checks" ? (
                <div id={id} role="group" aria-label={f.label} className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {f.options?.map((o) => (
                    <label key={o.value} className="flex min-h-9 items-center gap-2.5 text-sm">
                      <Checkbox checked={value.includes(o.value)} onCheckedChange={(on) => change(f.name, on ? [...(value as string[]), o.value] : (value as string[]).filter((v) => v !== o.value))} />
                      {o.label}
                    </label>
                  ))}
                </div>
              ) : (
                <Input id={id} type={f.type ?? "text"} aria-invalid={invalid} autoComplete={f.autoComplete ?? "off"} className="h-10" value={text} onChange={(e) => change(f.name, e.target.value)} />
              )}
            </Field>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t p-4">
        {failure && <p role="alert" className="w-full text-sm text-destructive">{failure}</p>}
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving && <Loader2 className="size-4 animate-spin" />}{submitLabel}</Button>
      </div>
    </form>
  )
}
