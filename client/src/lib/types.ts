export type Role = "ADMIN" | "MEMBER"
export type Service = "WEBSITE" | "UI_UX" | "SOFTWARE" | "AI"
export type EnquirySource = "WEBSITE_FORM" | "REFERRAL" | "PHONE" | "EMAIL" | "SOCIAL_MEDIA" | "WALK_IN"
export type EnquiryStatus = "NEW" | "CONTACTED" | "PROPOSAL_SENT" | "CONFIRMED" | "LOST"
export type ProjectStatus = "PLANNING" | "IN_PROGRESS" | "UNDER_REVIEW" | "COMPLETED" | "ON_HOLD"
export type Priority = "LOW" | "MEDIUM" | "HIGH"
export type DocumentCategory = "BRIEF" | "CONTRACT" | "DESIGN" | "REFERENCE" | "DELIVERABLE"

export interface User { id: string; name: string; email: string; role: Role }
export interface TeamUser extends User { isActive: boolean; createdAt: string }
interface Company { id: string; companyName: string }

export interface Client extends Company {
  contactName: string; email: string | null; phone: string | null; website: string | null
  serviceRequirements: string | null; services: Service[]; isArchived: boolean; isSample: boolean; createdAt: string
}
export interface ClientRow extends Client { projectCount: number; activeProjects: number; nextFollowUp: string | null }

export interface Enquiry {
  id: string; companyName: string; contactName: string; email: string | null; phone: string | null
  service: Service; source: EnquirySource; status: EnquiryStatus; details: string | null; receivedOn: string
  clientId: string | null; isSample: boolean
}
export interface EnquiryRow extends Enquiry {
  project: { id: string; title: string } | null
  nextFollowUp: { dueOn: string; nextAction: string | null } | null
}
export interface EnquiryDetail extends Enquiry {
  client: Company | null; project: { id: string; title: string } | null; matchingClient: Company | null; followUps: FollowUp[]
}

export interface FollowUp {
  id: string; dueOn: string; notes: string; nextAction: string | null; isDone: boolean; doneAt: string | null
  createdBy: { name: string } | null; enquiryId: string | null; clientId: string | null
  enquiry?: Company | null; client?: Company | null
}

export interface Project {
  id: string; title: string; scope: string | null; description: string | null; service: Service; status: ProjectStatus
  priority: Priority; startDate: string; deadline: string; completedAt: string | null; isSample: boolean; clientId: string
  client: Company; taskTotal: number; taskDone: number; progress: number; isOverdue: boolean
}
export interface Task {
  id: string; title: string; isMilestone: boolean; dueOn: string | null; isDone: boolean
  assigneeId: string | null; assignee: { id: string; name: string } | null
}
export interface ProjectDocument {
  id: string; name: string; size: number; category: DocumentCategory; createdAt: string
  uploadedById: string | null; uploadedBy: { name: string } | null
}
export interface Activity { id: string; summary: string; createdAt: string; user: { name: string } | null; projectId: string | null; clientId: string | null }
export interface ProjectDetail extends Omit<Project, "client"> {
  client: Company & { contactName: string; email: string | null; phone: string | null }
  enquiry: { id: string; receivedOn: string } | null
  tasks: Task[]; documents: ProjectDocument[]; activities: Activity[]
}
export interface ClientDetail extends Client { enquiries: Enquiry[]; projects: Project[]; followUps: FollowUp[] }

export interface Dashboard {
  today: string
  totals: { clients: number; clientsWithWork: number; newEnquiries: number; activeProjects: number; completedProjects: number; overdueProjects: number; dueFollowUps: number }
  enquiries: Partial<Record<EnquiryStatus, number>>
  projects: Partial<Record<ProjectStatus, number>>
  stages: { service: Service; status: ProjectStatus; count: number }[]
  months: { month: string; received: number; confirmed: number; open: number; lost: number; completed: number }[]
  overdueProjects: Project[]
  dueFollowUps: FollowUp[]
  upcoming: { kind: "project" | "task" | "milestone"; id: string; projectId: string; title: string; detail: string; dueOn: string }[]
  activity: Activity[]
}
export interface Report {
  type: string; title: string; columns: string[]; summary: [string, number][]
  rows: { id: string; sample: boolean; cells: string[] }[]
}
