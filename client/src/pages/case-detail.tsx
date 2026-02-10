import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useRoute, Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Clock,
  User,
  GraduationCap,
  FileText,
  Calendar,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Plus,
  Download,
} from "lucide-react";
import { useState } from "react";
import { format } from "date-fns";
import type {
  Case,
  CaseAction,
  Meeting,
  Approval,
  Student,
  StaffProfile,
} from "@shared/schema";
import { isUnauthorizedError } from "@/lib/auth-utils";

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
  pending_academic_approval: "Pending Approval",
  approved: "Approved",
  closed: "Closed",
};

const severityColors: Record<string, string> = {
  low: "bg-chart-2/10 text-chart-2",
  medium: "bg-chart-3/10 text-chart-3",
  high: "bg-chart-5/10 text-chart-5",
  critical: "bg-destructive/10 text-destructive",
};

export default function CaseDetail() {
  const [, params] = useRoute("/cases/:id");
  const caseId = params?.id;
  const { toast } = useToast();
  const { user } = useAuth();
  const [actionNotes, setActionNotes] = useState("");
  const [actionRecs, setActionRecs] = useState("");
  const [approvalComment, setApprovalComment] = useState("");
  const [showActionDialog, setShowActionDialog] = useState(false);

  const { data: profile } = useQuery<StaffProfile>({
    queryKey: ["/api/staff/me"],
    enabled: !!user,
  });

  const { data: caseData, isLoading } = useQuery<{
    case: Case;
    student: Student;
    actions: CaseAction[];
    meetings: Meeting[];
    approvals: Approval[];
  }>({
    queryKey: ["/api/cases", caseId],
    enabled: !!caseId,
  });

  const addActionMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/cases/${caseId}/actions`, {
        notes: actionNotes,
        recommendations: actionRecs,
        actionType: "counselor_action",
      });
    },
    onSuccess: () => {
      toast({ title: "Action added successfully" });
      setActionNotes("");
      setActionRecs("");
      setShowActionDialog(false);
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId] });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({ title: "Unauthorized", description: "Logging in again...", variant: "destructive" });
        setTimeout(() => { window.location.href = "/api/login"; }, 500);
        return;
      }
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const submitForApprovalMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/cases/${caseId}/submit-for-approval`);
    },
    onSuccess: () => {
      toast({ title: "Case submitted for approval" });
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (decision: string) => {
      await apiRequest("POST", `/api/cases/${caseId}/approve`, {
        decision,
        comments: approvalComment,
      });
    },
    onSuccess: () => {
      toast({ title: "Decision recorded" });
      setApprovalComment("");
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const closeMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/cases/${caseId}/close`, {
        resolutionNotes: approvalComment,
      });
    },
    onSuccess: () => {
      toast({ title: "Case closed" });
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  if (!caseData) {
    return (
      <div className="p-6 text-center">
        <p className="text-muted-foreground">Case not found</p>
      </div>
    );
  }

  const { case: c, student, actions, meetings, approvals: caseApprovals } = caseData;
  const role = profile?.role || "teacher";
  const isCounselor = role === "counselor";
  const isManagement = ["principal", "vp_academic", "vp_operations", "super_admin"].includes(role);

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/cases">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-mono text-muted-foreground" data-testid="text-ticket-id">
              {c.ticketId}
            </span>
            <Badge className={`${statusColors[c.status]}`}>
              {statusLabels[c.status]}
            </Badge>
            <Badge className={`${severityColors[c.severity]}`}>
              {c.severity}
            </Badge>
            {c.escalated && (
              <Badge className="bg-destructive/10 text-destructive">Escalated</Badge>
            )}
          </div>
          <h1 className="text-xl font-bold text-foreground mt-1" data-testid="text-case-title">
            {c.title}
          </h1>
        </div>
        <Button variant="outline" size="sm" asChild>
          <a href={`/api/cases/${caseId}/report`} target="_blank" data-testid="button-download-report">
            <Download className="mr-2 h-4 w-4" /> PDF Report
          </a>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Case Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-foreground leading-relaxed">{c.description}</p>
              <Separator />
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Type: </span>
                  <span className="font-medium text-foreground capitalize">{c.caseType}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Created: </span>
                  <span className="font-medium text-foreground">
                    {c.createdAt ? format(new Date(c.createdAt), "MMM d, yyyy") : "—"}
                  </span>
                </div>
                {c.closedAt && (
                  <div>
                    <span className="text-muted-foreground">Closed: </span>
                    <span className="font-medium text-foreground">
                      {format(new Date(c.closedAt), "MMM d, yyyy")}
                    </span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
              <CardTitle className="text-base">Actions & Timeline</CardTitle>
              {isCounselor && c.status !== "closed" && (
                <Dialog open={showActionDialog} onOpenChange={setShowActionDialog}>
                  <DialogTrigger asChild>
                    <Button size="sm" data-testid="button-add-action">
                      <Plus className="mr-1 h-3 w-3" /> Add Action
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add Counselor Action</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-2">
                      <div>
                        <label className="text-sm font-medium text-foreground">Action Notes</label>
                        <Textarea
                          value={actionNotes}
                          onChange={(e) => setActionNotes(e.target.value)}
                          placeholder="Describe actions taken..."
                          className="mt-1 min-h-[100px] resize-none"
                          data-testid="textarea-action-notes"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium text-foreground">Recommendations</label>
                        <Textarea
                          value={actionRecs}
                          onChange={(e) => setActionRecs(e.target.value)}
                          placeholder="Any recommendations..."
                          className="mt-1 resize-none"
                          data-testid="textarea-recommendations"
                        />
                      </div>
                      <Button
                        onClick={() => addActionMutation.mutate()}
                        disabled={addActionMutation.isPending || !actionNotes.trim()}
                        data-testid="button-submit-action"
                      >
                        {addActionMutation.isPending ? "Saving..." : "Save Action"}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {actions.length === 0 ? (
                <div className="p-8 text-center">
                  <FileText className="mx-auto mb-2 h-6 w-6 text-muted-foreground/50" />
                  <p className="text-sm text-muted-foreground">No actions recorded yet</p>
                </div>
              ) : (
                <div className="divide-y">
                  {actions.map((a) => (
                    <div key={a.id} className="px-6 py-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="secondary" className="text-xs capitalize">
                          {a.actionType.replace(/_/g, " ")}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {a.createdAt ? format(new Date(a.createdAt), "MMM d, yyyy h:mm a") : ""}
                        </span>
                      </div>
                      <p className="text-sm text-foreground">{a.notes}</p>
                      {a.recommendations && (
                        <p className="text-sm text-muted-foreground mt-1 italic">
                          Recommendation: {a.recommendations}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {meetings.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Meetings</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y">
                  {meetings.map((m) => (
                    <div key={m.id} className="px-6 py-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Calendar className="h-4 w-4 text-chart-1" />
                        <span className="text-sm font-medium text-foreground">
                          {format(new Date(m.meetingDate), "MMM d, yyyy h:mm a")}
                        </span>
                        <Badge variant="secondary" className="text-xs">{m.status}</Badge>
                      </div>
                      {m.location && (
                        <p className="text-xs text-muted-foreground">Location: {m.location}</p>
                      )}
                      {m.minutes && (
                        <div className="mt-2 p-3 rounded-md bg-muted/30">
                          <p className="text-xs font-medium text-muted-foreground mb-1">Meeting Minutes:</p>
                          <p className="text-sm text-foreground">{m.minutes}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {caseApprovals.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Approvals</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y">
                  {caseApprovals.map((a) => (
                    <div key={a.id} className="px-6 py-4">
                      <div className="flex items-center gap-2 mb-1">
                        {a.decision === "approved" ? (
                          <CheckCircle className="h-4 w-4 text-chart-2" />
                        ) : (
                          <XCircle className="h-4 w-4 text-destructive" />
                        )}
                        <span className="text-sm font-medium text-foreground capitalize">
                          {a.decision}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {a.createdAt ? format(new Date(a.createdAt), "MMM d, yyyy") : ""}
                        </span>
                      </div>
                      {a.comments && (
                        <p className="text-sm text-muted-foreground">{a.comments}</p>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <GraduationCap className="h-4 w-4" /> Student
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div>
                <span className="text-muted-foreground">Name: </span>
                <span className="font-medium text-foreground">
                  {student.firstName} {student.lastName}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">ID: </span>
                <span className="font-medium text-foreground">{student.studentId}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Grade: </span>
                <span className="font-medium text-foreground">{student.grade}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Class: </span>
                <span className="font-medium text-foreground">{student.classSection}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Year: </span>
                <span className="font-medium text-foreground">{student.academicYear}</span>
              </div>
            </CardContent>
          </Card>

          {isCounselor && c.status === "counselor_review" && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Submit for Approval</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  Submit this case for academic review after completing your actions.
                </p>
                <Button
                  onClick={() => submitForApprovalMutation.mutate()}
                  disabled={submitForApprovalMutation.isPending}
                  className="w-full"
                  data-testid="button-submit-approval"
                >
                  Submit for Academic Review
                </Button>
              </CardContent>
            </Card>
          )}

          {isManagement && (c.status === "pending_academic_approval" || c.status === "approved") && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Review & Decide</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  value={approvalComment}
                  onChange={(e) => setApprovalComment(e.target.value)}
                  placeholder="Add comments..."
                  className="resize-none"
                />
                <div className="flex gap-2">
                  <Button
                    onClick={() => approveMutation.mutate("approved")}
                    disabled={approveMutation.isPending}
                    className="flex-1"
                    data-testid="button-approve"
                  >
                    <CheckCircle className="mr-1 h-3 w-3" /> Approve
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => approveMutation.mutate("rejected")}
                    disabled={approveMutation.isPending}
                    className="flex-1"
                    data-testid="button-reject"
                  >
                    <XCircle className="mr-1 h-3 w-3" /> Reject
                  </Button>
                </div>
                {c.status === "approved" && (
                  <>
                    <Separator />
                    <Button
                      variant="outline"
                      onClick={() => closeMutation.mutate()}
                      disabled={closeMutation.isPending}
                      className="w-full"
                      data-testid="button-close-case"
                    >
                      Close Case
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
