import type { BadgeProps } from "@/components/ui/badge"
import type { DocumentCategory, EnquirySource, EnquiryStatus, Priority, ProjectStatus, Service } from "./types"

export const SERVICE: Record<Service, string> = { WEBSITE: "Website development", UI_UX: "UI/UX design", SOFTWARE: "Software development", AI: "AI solutions" }
export const SOURCE: Record<EnquirySource, string> = { WEBSITE_FORM: "Website form", REFERRAL: "Referral", PHONE: "Phone", EMAIL: "Email", SOCIAL_MEDIA: "Social media", WALK_IN: "Walk-in" }
export const ENQUIRY_STATUS: Record<EnquiryStatus, string> = { NEW: "New", CONTACTED: "Contacted", PROPOSAL_SENT: "Proposal sent", CONFIRMED: "Confirmed", LOST: "Lost" }
export const PROJECT_STATUS: Record<ProjectStatus, string> = { PLANNING: "Planning", IN_PROGRESS: "In progress", UNDER_REVIEW: "Under review", COMPLETED: "Completed", ON_HOLD: "On hold" }
export const PRIORITY: Record<Priority, string> = { HIGH: "High", MEDIUM: "Medium", LOW: "Low" }
export const CATEGORY: Record<DocumentCategory, string> = { BRIEF: "Brief", CONTRACT: "Contract", DESIGN: "Design", REFERENCE: "Reference", DELIVERABLE: "Deliverable" }

type Tone = BadgeProps["variant"]
export const STATUS_TONE: Record<EnquiryStatus | ProjectStatus, Tone> = {
  NEW: "grape", CONTACTED: "info", PROPOSAL_SENT: "medium", CONFIRMED: "low", LOST: "secondary",
  PLANNING: "grape", IN_PROGRESS: "info", UNDER_REVIEW: "medium", COMPLETED: "low", ON_HOLD: "secondary",
}
export const PRIORITY_TONE: Record<Priority, Tone> = { HIGH: "high", MEDIUM: "secondary", LOW: "secondary" }

export const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }))
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/* Dates from the server are calendar dates at UTC midnight, so they are always read back in UTC. */
export const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
export const formatMoment = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })
export const localIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
export const todayIso = () => localIso(new Date())
export const daysUntil = (iso: string) => Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(todayIso())) / 86_400_000)
export function relativeDay(iso: string) {
  const n = daysUntil(iso)
  if (n === 0) return "Today"
  if (n === 1) return "Tomorrow"
  return n < 0 ? `${plural(-n, "day")} late` : `In ${n} days`
}
