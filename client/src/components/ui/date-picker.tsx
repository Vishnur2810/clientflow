import { useState } from "react"
import { CalendarIcon } from "lucide-react"
import type { Matcher } from "react-day-picker"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { formFieldBase } from "./_shared"

interface DatePickerProps {
  id?: string
  /** Names the control when no visible label points at it. */
  label?: string
  value?: Date
  onChange?: (date: Date | undefined) => void
  placeholder?: string
  disabledDays?: Matcher
  invalid?: boolean
  className?: string
}

export function DatePicker({ id, label, value, onChange, placeholder = "Choose a date", disabledDays, invalid, className }: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const text = value?.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button id={id} type="button" aria-label={label && `${label}${text ? `: ${text}` : ""}`} data-invalid={invalid || undefined}
          className={cn(formFieldBase, "flex h-10 items-center py-2 text-left font-normal data-invalid:border-destructive", !value && "text-muted-foreground", className)}>
          <CalendarIcon className="mr-2 size-4 shrink-0 text-muted-foreground" />
          {text ?? placeholder}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start" 
        // Start on the chosen day, or today, so the arrow keys work at once.
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          const box = e.currentTarget as HTMLElement
          box.querySelector<HTMLElement>("[role=grid] button[tabindex='0']")?.focus()
        }}>
        <Calendar mode="single" selected={value} defaultMonth={value} disabled={disabledDays} onSelect={(d) => { onChange?.(d); setOpen(false) }} />
      </PopoverContent>
    </Popover>
  )
}
