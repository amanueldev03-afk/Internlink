// Root Refine application wiring all 11 role workspaces and public auth/verification routes.
import { Authenticated, Refine, useGetIdentity } from '@refinedev/core';
import routerProvider, {
  CatchAllNavigate,
  DocumentTitleHandler,
  NavigateToResource,
  UnsavedChangesNotifier,
} from '@refinedev/react-router';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { APP_NAV_ITEMS, refineResources } from '@/config/resources';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { VerifyDocumentPage } from '@/pages/auth/VerifyDocumentPage';
import { CompanyAdvisorPage } from '@/pages/company/CompanyAdvisorPage';
import { CompanyHrPage } from '@/pages/company/CompanyHrPage';
import { ClearanceOfficePage } from '@/pages/offices/ClearanceOfficePage';
import { InternshipsExplorePage } from '@/pages/student/InternshipsExplorePage';
import { MyApplicationsPage } from '@/pages/student/MyApplicationsPage';
import { StudentProfilePage } from '@/pages/student/StudentProfilePage';
import { StudentProjectPage } from '@/pages/student/StudentProjectPage';
import { CoordinatorDashboardPage } from '@/pages/university/CoordinatorDashboardPage';
import { DeanApprovalsPage } from '@/pages/university/DeanApprovalsPage';
import { InternshipOfficerPage } from '@/pages/university/InternshipOfficerPage';
import { UniversityAdvisorPage } from '@/pages/university/UniversityAdvisorPage';
import { accessControlProvider } from '@/providers/accessControlProvider';
import { authProvider } from '@/providers/authProvider';
import { dataProvider } from '@/providers/dataProvider';
import { ROLE_LABELS, type AuthenticatedIdentity } from '@/types';

function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function DashboardOverview() {
  const { data: identity } = useGetIdentity<AuthenticatedIdentity>();
  if (!identity) return null;

  const quickLinks = APP_NAV_ITEMS.filter(
    (item) => item.key !== 'dashboard' && item.roles.includes(identity.role),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Welcome back</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {identity.name}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Signed in as{' '}
            <span className="font-medium text-foreground">{ROLE_LABELS[identity.role]}</span>
            {identity.organization ? ` · ${identity.organization.name}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={identity.organization?.verificationStatus ?? 'VERIFIED'} />
          <Link
            to="/verify"
            className="text-xs font-medium text-primary hover:underline"
          >
            Public Document Verifier →
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {quickLinks.map((item) => (
          <Link key={item.key} to={item.path} className="group block">
            <Card className="h-full transition-colors group-hover:border-primary/50 group-hover:bg-accent/30">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-base">
                  {item.label}
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                </CardTitle>
                <CardDescription>Open {item.label.toLowerCase()} workspace</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Account & Access Summary
          </CardTitle>
          <CardDescription>Verified Better-Auth session</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Email</span>
            <span className="font-medium">{identity.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Role</span>
            <span className="font-medium">{ROLE_LABELS[identity.role]}</span>
          </div>
          {identity.role === 'DEAN' && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Dean approval is required only for placements flagged as escalated, special, or
              out-of-policy.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function InternshipsRoute() {
  const { data: identity } = useGetIdentity<AuthenticatedIdentity>();
  if (identity?.role === 'DEPT_COORDINATOR') return <CoordinatorDashboardPage />;
  if (identity?.role === 'COMPANY_HR') return <CompanyHrPage />;
  if (identity?.role === 'INTERNSHIP_OFFICER' || identity?.role === 'SYSTEM_ADMIN') {
    return <InternshipOfficerPage />;
  }
  return <InternshipsExplorePage />;
}

function ApplicationsRoute() {
  const { data: identity } = useGetIdentity<AuthenticatedIdentity>();
  if (identity?.role === 'DEPT_COORDINATOR') return <CoordinatorDashboardPage />;
  if (identity?.role === 'COMPANY_HR') return <CompanyHrPage />;
  if (identity?.role === 'INTERNSHIP_OFFICER') return <InternshipOfficerPage />;
  return <MyApplicationsPage />;
}

function ProjectsRoute() {
  const { data: identity } = useGetIdentity<AuthenticatedIdentity>();
  if (identity?.role === 'UNIV_ADVISOR') return <UniversityAdvisorPage />;
  if (identity?.role === 'COMPANY_ADVISOR') return <CompanyAdvisorPage />;
  if (identity?.role === 'DEPT_COORDINATOR') return <CoordinatorDashboardPage />;
  if (identity?.role === 'COMPANY_HR') return <CompanyHrPage />;
  return <StudentProjectPage />;
}

function ClearancesRoute() {
  const { data: identity } = useGetIdentity<AuthenticatedIdentity>();
  if (identity?.role === 'STUDENT') return <MyApplicationsPage />;
  return <ClearanceOfficePage />;
}

function DocumentsRoute() {
  const { data: identity } = useGetIdentity<AuthenticatedIdentity>();
  if (identity?.role === 'INTERNSHIP_OFFICER' || identity?.role === 'SYSTEM_ADMIN') {
    return <InternshipOfficerPage />;
  }
  return <MyApplicationsPage />;
}

function AiToolsRoute() {
  const { data: identity } = useGetIdentity<AuthenticatedIdentity>();
  if (identity?.role === 'UNIV_ADVISOR') return <UniversityAdvisorPage />;
  if (identity?.role === 'COMPANY_ADVISOR') return <CompanyAdvisorPage />;
  return <InternshipsExplorePage />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Refine
        routerProvider={routerProvider}
        authProvider={authProvider}
        dataProvider={dataProvider}
        accessControlProvider={accessControlProvider}
        resources={refineResources}
        options={{
          syncWithLocation: true,
          warnWhenUnsavedChanges: true,
        }}
      >
        <Routes>
          {/* Public Document Authenticity Verification */}
          <Route path="/verify" element={<VerifyDocumentPage />} />

          {/* Public Auth Routes */}
          <Route
            element={
              <Authenticated key="public-auth" fallback={<Outlet />}>
                <NavigateToResource resource="dashboard" />
              </Authenticated>
            }
          >
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Protected Role-Aware App Shell */}
          <Route
            element={
              <Authenticated key="protected-app" fallback={<CatchAllNavigate to="/login" />}>
                <AppShell />
              </Authenticated>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardOverview />} />
            <Route path="/internships" element={<InternshipsRoute />} />
            <Route path="/applications" element={<ApplicationsRoute />} />
            <Route path="/approvals/dean" element={<DeanApprovalsPage />} />
            <Route path="/clearances" element={<ClearancesRoute />} />
            <Route path="/projects" element={<ProjectsRoute />} />
            <Route path="/documents" element={<DocumentsRoute />} />
            <Route path="/ai-tools" element={<AiToolsRoute />} />
            <Route path="/admin/companies" element={<InternshipOfficerPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/profile" element={<StudentProfilePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        <UnsavedChangesNotifier />
        <DocumentTitleHandler />
      </Refine>
    </BrowserRouter>
  );
}
