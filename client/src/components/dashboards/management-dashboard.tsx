import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Shield,
  Clock,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  BarChart3,
  Users,
  Bell,
} from "lucide-react";
import type { Case } from "@shared/schema";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const roleLabels: Record<string, string> = {
  principal: "Principal",
  vp_academic: "VP Academic",
  vp_operations: "VP Operations",
};

const statusColors: Record<string, string> = {
  open: "bg-chart-3/10 text-chart-3",
  counselor_review: "bg-chart-4/10 text-chart-4",
  pending_academic_approval: "bg-chart-1/10 text-chart-1",
  approved: "bg-chart-2/10 text-chart-2",
  closed: "bg-muted text-muted-foreground",
};

const statusLabels: Record<string, string> = {
  open: "Open",
  counselor_review: "Counselor Review",
  pending_academic_approval: "VP Operations Review",
  approved: "Approved",
  closed: "Closed",
};

const CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

export function ManagementDashboard({ role }: { role: string }) {
  const { toast } = useToast();
  const canSendReminders = ["principal"].includes(role);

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

  const { data: cases, isLoading } = useQuery<Case[]>({
    queryKey: ["/api/cases"],
  });

  const { data: stats } = useQuery<{
    total: number;
    open: number;
    closed: number;
    pending: number;
    escalated: number;
    avgResolution: number;
  }>({
    queryKey: ["/api/management/stats"],
  });

  const pendingApproval = cases?.filter(
    (c) => c.status === "pending_academic_approval" || c.status === "approved"
  ) || [];

  const escalatedCases = cases?.filter((c) => c.escalated) || [];

  const pieData = stats
    ? [
        { name: "Open", value: stats.open },
        { name: "Pending", value: stats.pending },
        { name: "Closed", value: stats.closed },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground" data-testid="text-mgmt-title">
            {roleLabels[role] || "Management"} Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Monitor cases, approve actions, and track performance
          </p>
        </div>
        <div className="flex gap-2">
          {canSendReminders && (
            <Button
              variant="outline"
              onClick={() => reminderMutation.mutate()}
              disabled={reminderMutation.isPending}
              data-testid="button-send-reminders"
            >
              <Bell className="mr-2 h-4 w-4" />
              {reminderMutation.isPending ? "Sending..." : "Send Reminders"}
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link href="/analytics" data-testid="link-analytics">
              <BarChart3 className="mr-2 h-4 w-4" /> Analytics
            </Link>
          </Button>
          <Button asChild>
            <Link href="/approvals" data-testid="link-approvals">
              <Shield className="mr-2 h-4 w-4" /> Approvals
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Total Cases</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.total ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <TrendingUp className="h-5 w-5 text-primary" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Open</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.open ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <Clock className="h-5 w-5 text-chart-3" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.pending ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <Shield className="h-5 w-5 text-chart-1" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Closed</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.closed ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <CheckCircle className="h-5 w-5 text-chart-2" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Escalated</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.escalated ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Case Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length > 0 ? (
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      dataKey="value"
                      label={({ name, value }) => `${name}: ${value}`}
                    >
                      {pieData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
                No data available
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <CardTitle className="text-base">Approval Queue</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/approvals">
                View All <ArrowRight className="ml-1 h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}
              </div>
            ) : pendingApproval.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">No pending approvals</p>
              </div>
            ) : (
              <div className="divide-y">
                {pendingApproval.slice(0, 5).map((c) => (
                  <Link
                    key={c.id}
                    href={`/cases/${c.id}`}
                    className="flex items-center gap-4 px-6 py-3 hover-elevate"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-mono text-muted-foreground">{c.ticketId}</p>
                      <p className="text-sm font-medium text-foreground truncate">{c.title}</p>
                    </div>
                    <Badge className={`text-xs ${statusColors[c.status]}`}>
                      {statusLabels[c.status]}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {escalatedCases.length > 0 && (
        <Card className="border-destructive/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              Escalated Cases
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {escalatedCases.slice(0, 5).map((c) => (
                <Link
                  key={c.id}
                  href={`/cases/${c.id}`}
                  className="flex items-center gap-4 px-6 py-3 hover-elevate"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-mono text-muted-foreground">{c.ticketId}</p>
                    <p className="text-sm font-medium text-foreground truncate">{c.title}</p>
                  </div>
                  <Badge className="bg-destructive/10 text-destructive text-xs">Escalated</Badge>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
