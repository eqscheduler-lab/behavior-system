import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import type { StaffProfile } from "@shared/schema";
import { TeacherDashboard } from "@/components/dashboards/teacher-dashboard";
import { CounselorDashboard } from "@/components/dashboards/counselor-dashboard";
import { ManagementDashboard } from "@/components/dashboards/management-dashboard";
import { AdminDashboard } from "@/components/dashboards/admin-dashboard";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const { user } = useAuth();
  const { data: profile, isLoading } = useQuery<StaffProfile>({
    queryKey: ["/api/staff/me"],
    enabled: !!user,
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  const role = profile?.role || "teacher";

  switch (role) {
    case "super_admin":
    case "school_coordinator":
      return <AdminDashboard />;
    case "directorate":
      return <AdminDashboard />;
    case "principal":
    case "vp_academic":
    case "vp_operations":
      return <ManagementDashboard role={role} />;
    case "counselor":
      return <CounselorDashboard />;
    case "teacher":
    default:
      return <TeacherDashboard />;
  }
}
