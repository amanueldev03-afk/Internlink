// Root Refine application configuring providers, React Router, protected layout shell, and role-aware dashboard.
import { Authenticated, Refine, useGetIdentity } from '@refinedev/core';
import routerProvider, {
  CatchAllNavigate,
  DocumentTitleHandler,
  NavigateToResource,
  UnsavedChangesNotifier,
} from '@refinedev/react-router';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { ClearanceChecklist } from '@/components/shared/ClearanceChecklist';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { APP_NAV_ITEMS, refineResources } from '@/config/resources';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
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
            Signed in as <span className="font-medium text-foreground">{ROLE_LABELS[identity.role]}</span>
            {identity.organization ? ` · ${identity.organization.name}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={identity.organization?.verificationStatus ?? 'VERIFIED'} />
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Account & Access Summary
            </CardTitle>
            <CardDescription>Verified session hydrated from Better-Auth</CardDescription>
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
            <div className="flex justify-between">
              <span className="text-muted-foreground">Account Status</span>
              <StatusBadge status={identity.isActive ? 'VERIFIED' : 'REJECTED'} />
            </div>
            {identity.role === 'DEAN' && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Dean approval is required only for placements flagged as escalated, special, or
                out-of-policy.
              </div>
            )}
          </CardContent>
        </Card>

        {['STUDENT', 'DORM_ADMIN', 'FINANCE_OFFICER', 'STUDENT_UNION', 'INTERNSHIP_OFFICER'].includes(
          identity.role,
        ) && (
          <ClearanceChecklist
            overallStatus="INCOMPLETE"
            items={[
              { id: 'preview-dorm', office: 'DORM_ADMIN', status: 'PENDING' },
              { id: 'preview-finance', office: 'FINANCE_OFFICER', status: 'PENDING' },
              { id: 'preview-union', office: 'STUDENT_UNION', status: 'PENDING' },
            ]}
          />
        )}
      </div>
    </div>
  );
}

function ModulePlaceholder({ title }: { title: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-primary" />
          {title}
        </CardTitle>
        <CardDescription>
          Route shell connected to Refine access control. Interactive module views will be built in
          Milestone 8.
        </CardDescription>
      </CardHeader>
    </Card>
  );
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

          <Route
            element={
              <Authenticated key="protected-app" fallback={<CatchAllNavigate to="/login" />}>
                <AppShell />
              </Authenticated>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardOverview />} />
            <Route path="/internships" element={<ModulePlaceholder title="Internships" />} />
            <Route path="/applications" element={<ModulePlaceholder title="Applications" />} />
            <Route
              path="/approvals/dean"
              element={<ModulePlaceholder title="Dean Escalation Queue" />}
            />
            <Route
              path="/clearances"
              element={<ModulePlaceholder title="Clearances & Accommodation" />}
            />
            <Route
              path="/projects"
              element={<ModulePlaceholder title="Projects, Reports & Evaluations" />}
            />
            <Route
              path="/documents"
              element={<ModulePlaceholder title="Official Documents & Verification" />}
            />
            <Route path="/ai-tools" element={<ModulePlaceholder title="AI Career Tools" />} />
            <Route
              path="/admin/companies"
              element={<ModulePlaceholder title="Company Approvals" />}
            />
            <Route path="/admin/users" element={<ModulePlaceholder title="User Management" />} />
            <Route path="/profile" element={<ModulePlaceholder title="My Student Profile" />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        <UnsavedChangesNotifier />
        <DocumentTitleHandler />
      </Refine>
    </BrowserRouter>
  );
}
