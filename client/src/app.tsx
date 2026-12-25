import { lazy, Suspense } from "react"
import { Navigate, Route, Routes } from "react-router"
import { AppShell } from "@/components/app-shell"
import { ErrorState, PageHeader, PageLoading } from "@/components/shared"
import { useAuth } from "@/lib/hooks"
import { ClientDetailPage, ClientsPage } from "@/pages/clients"
import { EnquiriesPage, EnquiryDetailPage } from "@/pages/enquiries"
import { FollowUpsPage } from "@/pages/follow-ups"
import { LoginPage } from "@/pages/login"
import { ProjectDetailPage } from "@/pages/project-detail"
import { ProjectsPage } from "@/pages/projects"
import { ReportsPage } from "@/pages/reports"
import { TeamPage } from "@/pages/team"
import { Button } from "@/components/ui/button"
import { Empty } from "@/components/ui/empty"
import { Link } from "react-router"

// The charts are the heaviest part of the app, so they load with the dashboard only.
const DashboardPage = lazy(() => import("@/pages/dashboard"))

export function App() {
  const { user, loading, error, signOut } = useAuth()
  if (loading) return <div className="p-6"><PageLoading /></div>
  if (error && !user) return <div className="mx-auto max-w-lg p-6 pt-24"><ErrorState error={error} /><Button variant="link" onClick={signOut}>Sign out</Button></div>
  if (!user) return <LoginPage />
  return (
    <AppShell>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/enquiries" element={<EnquiriesPage />} />
          <Route path="/enquiries/:id" element={<EnquiryDetailPage />} />
          <Route path="/follow-ups" element={<FollowUpsPage />} />
          <Route path="/clients" element={<ClientsPage />} />
          <Route path="/clients/:id" element={<ClientDetailPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/team" element={user.role === "ADMIN" ? <TeamPage /> : <Navigate to="/" replace />} />
          <Route path="*" element={<><PageHeader title="Page not found" /><Empty title="Nothing is saved at this address" description="It may be mistyped, or the record was deleted." action={<Button asChild><Link to="/">Go to dashboard</Link></Button>} /></>} />
        </Routes>
      </Suspense>
    </AppShell>
  )
}
