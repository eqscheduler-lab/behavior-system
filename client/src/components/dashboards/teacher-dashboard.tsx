import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  FileText,
  Plus,
  Clock,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import type { Case } from "@shared/schema";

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

const severityColors: Record<string, string> = {
  low: "bg-chart-2/10 text-chart-2",
  medium: "bg-chart-3/10 text-chart-3",
  high: "bg-chart-5/10 text-chart-5",
  critical: "bg-destructive/10 text-destructive",
};

export function TeacherDashboard() {
  const { data: cases, isLoading } = useQuery<Case[]>({
    queryKey: ["/api/cases"],
  });

  const { data: stats } = useQuery<{
    total: number;
    open: number;
    closed: number;
    pending: number;
  }>({
    queryKey: ["/api/cases/stats"],
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground" data-testid="text-dashboard-title">
            Teacher Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage and track student behavior cases
          </p>
        </div>
        <Button asChild data-testid="button-new-case">
          <Link href="/cases/new">
            <Plus className="mr-2 h-4 w-4" /> New Case
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Total Cases</p>
                <p className="text-2xl font-bold text-foreground" data-testid="text-stat-total">
                  {isLoading ? <Skeleton className="h-8 w-12 inline-block" /> : stats?.total || 0}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                <FileText className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Open</p>
                <p className="text-2xl font-bold text-foreground" data-testid="text-stat-open">
                  {isLoading ? <Skeleton className="h-8 w-12 inline-block" /> : stats?.open || 0}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-chart-3/10">
                <Clock className="h-5 w-5 text-chart-3" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold text-foreground" data-testid="text-stat-pending">
                  {isLoading ? <Skeleton className="h-8 w-12 inline-block" /> : stats?.pending || 0}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-chart-1/10">
                <AlertTriangle className="h-5 w-5 text-chart-1" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Closed</p>
                <p className="text-2xl font-bold text-foreground" data-testid="text-stat-closed">
                  {isLoading ? <Skeleton className="h-8 w-12 inline-block" /> : stats?.closed || 0}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-chart-2/10">
                <CheckCircle className="h-5 w-5 text-chart-2" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
          <CardTitle className="text-base">Recent Cases</CardTitle>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/cases" data-testid="link-view-all-cases">
              View All <ArrowRight className="ml-1 h-3 w-3" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : !cases || cases.length === 0 ? (
            <div className="p-8 text-center">
              <FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">No cases yet</p>
              <Button variant="outline" size="sm" className="mt-3" asChild>
                <Link href="/cases/new">Create Your First Case</Link>
              </Button>
            </div>
          ) : (
            <div className="divide-y">
              {cases.slice(0, 8).map((c) => (
                <Link
                  key={c.id}
                  href={`/cases/${c.id}`}
                  className="flex items-center gap-4 px-6 py-3 hover-elevate"
                  data-testid={`link-case-${c.id}`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono text-muted-foreground">
                        {c.ticketId}
                      </span>
                      <Badge className={`text-xs ${severityColors[c.severity] || ""}`}>
                        {c.severity}
                      </Badge>
                    </div>
                    <p className="text-sm font-medium text-foreground truncate mt-0.5">
                      {c.title}
                    </p>
                  </div>
                  <Badge className={`text-xs whitespace-nowrap ${statusColors[c.status] || ""}`}>
                    {statusLabels[c.status] || c.status}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
