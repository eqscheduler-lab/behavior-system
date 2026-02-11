import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  ClipboardList,
  Calendar,
  Clock,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  FileText,
  Users,
} from "lucide-react";
import type { Case, Meeting } from "@shared/schema";
import { format } from "date-fns";

const statusColors: Record<string, string> = {
  open: "bg-chart-3/10 text-chart-3",
  counselor_review: "bg-chart-4/10 text-chart-4",
  pending_academic_approval: "bg-chart-1/10 text-chart-1",
  approved: "bg-chart-2/10 text-chart-2",
  closed: "bg-muted text-muted-foreground",
};

const statusLabels: Record<string, string> = {
  open: "Open",
  counselor_review: "In Review",
  pending_academic_approval: "VP Operations Review",
  approved: "Approved",
  closed: "Closed",
};

export function CounselorDashboard() {
  const { data: cases, isLoading: casesLoading } = useQuery<Case[]>({
    queryKey: ["/api/cases"],
  });

  const { data: meetings, isLoading: meetingsLoading } = useQuery<Meeting[]>({
    queryKey: ["/api/meetings"],
  });

  const { data: stats } = useQuery<{
    assigned: number;
    pendingActions: number;
    meetingsScheduled: number;
    pendingMinutes: number;
  }>({
    queryKey: ["/api/counselor/stats"],
  });

  const openCases = cases?.filter((c) => c.status !== "closed") || [];
  const upcomingMeetings =
    meetings?.filter((m) => m.status === "scheduled" && new Date(m.meetingDate) >= new Date()) || [];
  const pendingMinutesMeetings =
    meetings?.filter((m) => m.status !== "scheduled" && !m.minutesSubmitted) || [];

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground" data-testid="text-counselor-title">
          Counselor Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          Review cases, manage actions, and schedule meetings
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Assigned Cases</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.assigned ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                <ClipboardList className="h-5 w-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Pending Actions</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.pendingActions ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-chart-3/10">
                <AlertTriangle className="h-5 w-5 text-chart-3" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Upcoming Meetings</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.meetingsScheduled ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-chart-1/10">
                <Calendar className="h-5 w-5 text-chart-1" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Pending Minutes</p>
                <p className="text-2xl font-bold text-foreground">
                  {stats?.pendingMinutes ?? <Skeleton className="h-8 w-10 inline-block" />}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-chart-5/10">
                <FileText className="h-5 w-5 text-chart-5" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <CardTitle className="text-base">Open Cases</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/cases">View All <ArrowRight className="ml-1 h-3 w-3" /></Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {casesLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}
              </div>
            ) : openCases.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">No open cases assigned</p>
              </div>
            ) : (
              <div className="divide-y">
                {openCases.slice(0, 5).map((c) => (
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

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <CardTitle className="text-base">Upcoming Meetings</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/meetings">View All <ArrowRight className="ml-1 h-3 w-3" /></Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {meetingsLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}
              </div>
            ) : upcomingMeetings.length === 0 ? (
              <div className="p-8 text-center">
                <Calendar className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">No upcoming meetings</p>
              </div>
            ) : (
              <div className="divide-y">
                {upcomingMeetings.slice(0, 5).map((m) => (
                  <Link
                    key={m.id}
                    href={`/meetings`}
                    className="flex items-center gap-4 px-6 py-3 hover-elevate"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-md bg-chart-1/10 flex-shrink-0">
                      <Calendar className="h-5 w-5 text-chart-1" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {m.location || "Meeting"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(m.meetingDate), "MMM d, yyyy h:mm a")}
                      </p>
                    </div>
                    {!m.minutesSubmitted && m.status !== "scheduled" && (
                      <Badge className="bg-chart-3/10 text-chart-3 text-xs">Minutes Due</Badge>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {pendingMinutesMeetings.length > 0 && (
        <Card className="border-chart-3/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-chart-3" />
              Meetings Awaiting Minutes
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {pendingMinutesMeetings.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-4 px-6 py-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{m.location || "Meeting"}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(m.meetingDate), "MMM d, yyyy")}
                    </p>
                  </div>
                  <Button size="sm" asChild>
                    <Link href={`/meetings`}>Submit Minutes</Link>
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
