import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/hooks/use-auth";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import CasesPage from "@/pages/cases";
import CaseNew from "@/pages/case-new";
import CaseDetail from "@/pages/case-detail";
import MeetingsPage from "@/pages/meetings";
import ApprovalsPage from "@/pages/approvals";
import AnalyticsPage from "@/pages/analytics";
import NotificationsPage from "@/pages/notifications";
import AdminStaffPage from "@/pages/admin-staff";
import AdminStudentsPage from "@/pages/admin-students";
import AdminSchoolsPage from "@/pages/admin-schools";
import AdminSettingsPage from "@/pages/admin-settings";
import AdminRolesPage from "@/pages/admin-roles";
import DirectoratePage from "@/pages/directorate";
import StudentHistoryPage from "@/pages/student-history";
import ChangePasswordPage from "@/pages/change-password";
import ProfilePage from "@/pages/profile";
import VerifyPage from "@/pages/verify";

function AuthenticatedLayout() {
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex items-center justify-between gap-4 p-2 border-b sticky top-0 z-50 bg-background/80 backdrop-blur-md">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <ThemeToggle />
          </header>
          <main className="flex-1 overflow-auto">
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/dashboard" component={Dashboard} />
              <Route path="/cases" component={CasesPage} />
              <Route path="/cases/new" component={CaseNew} />
              <Route path="/cases/:id" component={CaseDetail} />
              <Route path="/meetings" component={MeetingsPage} />
              <Route path="/approvals" component={ApprovalsPage} />
              <Route path="/analytics" component={AnalyticsPage} />
              <Route path="/notifications" component={NotificationsPage} />
              <Route path="/directorate" component={DirectoratePage} />
              <Route path="/student-history" component={StudentHistoryPage} />
              <Route path="/change-password" component={ChangePasswordPage} />
              <Route path="/profile" component={ProfilePage} />
              <Route path="/admin/staff" component={AdminStaffPage} />
              <Route path="/admin/students" component={AdminStudentsPage} />
              <Route path="/admin/schools" component={AdminSchoolsPage} />
              <Route path="/admin/settings" component={AdminSettingsPage} />
              <Route path="/admin/roles" component={AdminRolesPage} />
              <Route component={NotFound} />
            </Switch>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function AppRouter() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="space-y-4 text-center">
          <Skeleton className="h-10 w-10 rounded-md mx-auto" />
          <Skeleton className="h-4 w-32 mx-auto" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Landing />;
  }

  return <AuthenticatedLayout />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <Toaster />
          <Switch>
            <Route path="/verify/:ticketId" component={VerifyPage} />
            <Route>
              <AppRouter />
            </Route>
          </Switch>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
