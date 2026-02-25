import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Users,
  GraduationCap,
  School,
  Settings,
  BarChart3,
  Shield,
  ArrowRight,
  Bell,
} from "lucide-react";

export function AdminDashboard() {
  const { toast } = useToast();

  const reminderMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/send-reminders");
      return res.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Reminders Sent",
        description: data.message,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send reminders",
        variant: "destructive",
      });
    },
  });

  const { data: stats } = useQuery<{
    totalStaff: number;
    totalStudents: number;
    totalSchools: number;
    totalCases: number;
    openCases: number;
    closedCases: number;
  }>({
    queryKey: ["/api/admin/stats"],
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground" data-testid="text-admin-title">
            Admin Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            System overview and management
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => reminderMutation.mutate()}
            disabled={reminderMutation.isPending}
            data-testid="button-send-reminders"
          >
            <Bell className="mr-2 h-4 w-4" />
            {reminderMutation.isPending ? "Sending..." : "Send Reminders"}
          </Button>
          <Button asChild>
            <Link href="/admin/settings">
              <Settings className="mr-2 h-4 w-4" /> Settings
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="hover-elevate">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Schools</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.totalSchools ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                <School className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Staff Members</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.totalStaff ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-chart-1/10">
                <Users className="h-5 w-5 text-chart-1" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Students</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.totalStudents ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-chart-2/10">
                <GraduationCap className="h-5 w-5 text-chart-2" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Total Cases</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.totalCases ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-chart-4/10">
                <BarChart3 className="h-5 w-5 text-chart-4" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="hover-elevate">
          <Link href="/admin/staff">
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="text-base">Staff Management</CardTitle>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Manage staff accounts, roles, and permissions across all schools
              </p>
            </CardContent>
          </Link>
        </Card>
        <Card className="hover-elevate">
          <Link href="/admin/students">
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="text-base">Student Management</CardTitle>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Add, edit, and manage student records and enrollment data
              </p>
            </CardContent>
          </Link>
        </Card>
        <Card className="hover-elevate">
          <Link href="/admin/schools">
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <CardTitle className="text-base">School Management</CardTitle>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Configure schools, branding, and system-wide settings
              </p>
            </CardContent>
          </Link>
        </Card>
      </div>
    </div>
  );
}
