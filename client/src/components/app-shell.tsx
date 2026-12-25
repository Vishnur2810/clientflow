import { useEffect, type ComponentProps, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useLocation } from "react-router"
import { BriefcaseBusiness, CalendarClock, CalendarPlus, ChartColumn, Ellipsis, FolderKanban, FolderPlus, Inbox, KeyRound, LayoutDashboard, LogOut, MessageSquarePlus, UserCog, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { FormDialog } from "@/components/form-dialog"
import { ClientForm, EnquiryForm, FollowUpForm, ProjectForm } from "@/components/record-forms"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { api } from "@/lib/api"
import { useAuth } from "@/lib/hooks"
import type { Dashboard } from "@/lib/types"
import { cn } from "@/lib/utils"

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/enquiries", label: "Enquiries", icon: Inbox, count: "newEnquiries", means: "new" },
  { to: "/follow-ups", label: "Follow-ups", icon: CalendarClock, count: "dueFollowUps", means: "due" },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/clients", label: "Clients", icon: BriefcaseBusiness },
  { to: "/reports", label: "Reports", icon: ChartColumn },
  { to: "/team", label: "Team", icon: UserCog, admin: true },
] as const
/** On a phone the first four fit in the bottom bar. The rest sit under More. */
const IN_BAR = 4

export function Logo({ light }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden><rect width="32" height="32" rx="10" fill={light ? "white" : "var(--feature)"} /><path d="M7 9c7 0 7 4.500 18 4.500v5C14 18.500 14 23 7 23z" fill={light ? "var(--feature)" : "white"} /></svg>
      <span className="text-lg font-semibold tracking-tight whitespace-nowrap">ClientFlow</span>
    </span>
  )
}

function useNavigation() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const { data } = useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/dashboard") })
  return NAV.filter((n) => !("admin" in n) || user?.role === "ADMIN").map((n) => ({
    ...n,
    active: n.to === "/" ? pathname === "/" : pathname.startsWith(n.to),
    waiting: "count" in n ? (data?.totals[n.count] ?? 0) : 0,
    means: "means" in n ? n.means : "",
  }))
}

function Account() {
  const { user, signOut } = useAuth()
  const initials = (user?.name ?? "").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-full p-0.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-foreground">
        <span className="sr-only text-right leading-tight sm:not-sr-only"><span className="block text-sm font-medium">{user?.name}</span><span className="block text-xs text-muted-foreground">{user?.role === "ADMIN" ? "Admin" : "Team member"}</span></span>
        <span aria-hidden className="flex size-10 items-center justify-center rounded-full border-2 border-card bg-tint-2 text-sm font-semibold">{initials}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <FormDialog
          title="Change password" submitLabel="Change password"
          fields={[{ name: "currentPassword", label: "Current password", type: "password", autoComplete: "current-password" }, { name: "newPassword", label: "New password", type: "password", autoComplete: "new-password", hint: "At least 8 characters." }]}
          onSubmit={async (v) => { await api.post("/auth/password", v); toast.success("Password changed") }}
          trigger={<DropdownMenuItem onSelect={(e) => e.preventDefault()}><KeyRound className="mr-2 size-4" />Change password</DropdownMenuItem>}
        />
        <DropdownMenuItem onSelect={signOut}><LogOut className="mr-2 size-4" />Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function TopNav() {
  return (
    <nav aria-label="Main" className="hidden rounded-full bg-card p-1 shadow-[var(--shadow-float)] min-[1120px]:block">
      <ul className="flex">
        {useNavigation().map(({ to, label, active, waiting, means }) => (
          <li key={to}>
            <Link to={to} aria-current={active ? "page" : undefined} className={cn("flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors hover:bg-accent", active && "bg-feature text-feature-foreground hover:bg-feature")}>
              {label}
              {waiting > 0 && <span className={cn("rounded-full px-2 text-xs leading-5 font-semibold tabular-nums", active ? "bg-card text-foreground" : "bg-tint-1")}>{waiting}<span className="sr-only"> {means}</span></span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Phones and tablets: the same places, within reach of a thumb. */
function BottomNav() {
  const items = useNavigation()
  const more = items.slice(IN_BAR)
  const tab = "relative flex h-14 w-full flex-col items-center justify-center gap-1 rounded-full text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-feature-foreground"
  return (
    <nav aria-label="Main" className="fixed inset-x-3 bottom-3 z-30 mx-auto max-w-lg rounded-full bg-feature p-1 text-feature-foreground shadow-[var(--shadow-float)] min-[1120px]:hidden">
      <ul className="grid grid-cols-5">
        {items.slice(0, IN_BAR).map(({ to, label, icon: Icon, active, waiting, means }) => (
          <li key={to}><Link to={to} aria-current={active ? "page" : undefined} className={tab}>
            <span className={cn("rounded-full px-4 py-0.5", active && "bg-card text-foreground")}><Icon aria-hidden className="size-5" /></span>{label}
            {waiting > 0 && <span className="absolute top-1 left-1/2 ml-1.5 min-w-4 rounded-full bg-tint-2 px-1 text-center text-xs leading-4 font-semibold text-foreground tabular-nums">{waiting}<span className="sr-only"> {means}</span></span>}
          </Link></li>
        ))}
        <li>
          <DropdownMenu>
            <DropdownMenuTrigger className={tab}><span className={cn("rounded-full px-4 py-0.5", more.some((m) => m.active) && "bg-card text-foreground")}><Ellipsis aria-hidden className="size-5" /></span>More</DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" sideOffset={12} className="w-48">
              {more.map(({ to, label, icon: Icon, active }) => <DropdownMenuItem key={to} asChild className="h-11"><Link to={to} aria-current={active ? "page" : undefined}><Icon className="mr-2 size-4" />{label}</Link></DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        </li>
      </ul>
    </nav>
  )
}

function DockButton({ label, icon: Icon, ...props }: { label: string; icon: typeof Inbox } & ComponentProps<"button">) {
  return (
    <button type="button" aria-label={label} {...props} className="group relative flex size-11 items-center justify-center rounded-full outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-feature-foreground">
      <Icon className="size-5" />
      <span aria-hidden className="pointer-events-none absolute left-full ml-3 rounded-full bg-foreground px-3 py-1.5 text-xs font-medium whitespace-nowrap text-background opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{label}</span>
    </button>
  )
}

/** Adds a record from any page. */
function Dock() {
  return (
    <aside aria-label="Quick add" className="fixed top-1/2 left-4 z-30 hidden -translate-y-1/2 flex-col gap-1 rounded-full bg-feature p-1.5 text-feature-foreground shadow-[var(--shadow-float)] xl:flex">
      <EnquiryForm trigger={<DockButton label="Add enquiry" icon={MessageSquarePlus} />} />
      <FollowUpForm trigger={<DockButton label="Add follow-up" icon={CalendarPlus} />} />
      <ProjectForm trigger={<DockButton label="Add project" icon={FolderPlus} />} />
      <ClientForm trigger={<DockButton label="Add client" icon={UserPlus} />} />
    </aside>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <div className="mx-auto max-w-[104rem] px-4 pb-28 md:px-8 min-[1120px]:pb-10 xl:pl-24">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-card focus:px-4 focus:py-2">Skip to content</a>
      <header className="flex items-center justify-between gap-4 py-4 min-[1120px]:grid min-[1120px]:grid-cols-[1fr_auto_1fr]">
        <Link to="/" aria-label="ClientFlow dashboard" className="w-fit rounded-xl"><Logo /></Link>
        <TopNav />
        <div className="flex justify-end"><Account /></div>
      </header>
      <Dock />
      <main id="main" tabIndex={-1} className="flex min-w-0 flex-col gap-6 pt-2 outline-none">{children}</main>
      <BottomNav />
    </div>
  )
}
