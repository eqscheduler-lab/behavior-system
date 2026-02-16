import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useRoute, Link, useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
  MessageSquare,
  ClipboardCheck,
  Send,
  Trash2,
  RefreshCw,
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

export default function CaseDetail() {
  const [, params] = useRoute("/cases/:id");
  const caseId = params?.id;
  const { toast } = useToast();
  const { user } = useAuth();
  const [actionNotes, setActionNotes] = useState("");
  const [actionRecs, setActionRecs] = useState("");
  const [approvalComment, setApprovalComment] = useState("");
  const [showActionDialog, setShowActionDialog] = useState(false);

  const [wantsMeeting, setWantsMeeting] = useState(false);
  const [meetingDate, setMeetingDate] = useState("");
  const [meetingLocation, setMeetingLocation] = useState("");
  const [meetingAgenda, setMeetingAgenda] = useState("");
  const [meetingType, setMeetingType] = useState("parent_meeting");
  const [meetingParentEmail, setMeetingParentEmail] = useState("");
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);

  const [minutesText, setMinutesText] = useState("");
  const [editingMinutesMeetingId, setEditingMinutesMeetingId] = useState<number | null>(null);

  const [interventionType, setInterventionType] = useState("counseling_session");
  const [interventionDesc, setInterventionDesc] = useState("");
  const [interventionOutcome, setInterventionOutcome] = useState("");
  const [interventionFollowUp, setInterventionFollowUp] = useState("");
  const [showInterventionForm, setShowInterventionForm] = useState(false);

  const [showReassignDialog, setShowReassignDialog] = useState(false);
  const [selectedCounselorId, setSelectedCounselorId] = useState("");

  const { data: profile } = useQuery<StaffProfile>({
    queryKey: ["/api/staff/me"],
    enabled: !!user,
  });

  const { data: schoolStaff } = useQuery<{ userId: string; fullName: string; role: string; staffId: string }[]>({
    queryKey: ["/api/staff/school-list"],
    enabled: !!user,
  });

  const { data: caseData, isLoading } = useQuery<{
    case: Case;
    student: Student;
    actions: (CaseAction & { actionByName?: string; actionByRole?: string })[];
    meetings: Meeting[];
    approvals: Approval[];
    reporterName: string;
    reporterRole: string;
    counselorName: string | null;
    counselorRole: string | null;
  }>({
    queryKey: ["/api/cases", caseId],
    enabled: !!caseId,
  });

  const { data: interventionsList, isLoading: interventionsLoading } = useQuery<any[]>({
    queryKey: [`/api/cases/${caseId}/interventions`],
    enabled: !!caseId,
  });

  const addInterventionMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/cases/${caseId}/interventions`, {
        interventionType,
        description: interventionDesc,
        outcome: interventionOutcome || null,
        followUpDate: interventionFollowUp || null,
      });
    },
    onSuccess: () => {
      toast({ title: "Intervention documented" });
      setInterventionDesc("");
      setInterventionOutcome("");
      setInterventionFollowUp("");
      setShowInterventionForm(false);
      queryClient.invalidateQueries({ queryKey: [`/api/cases/${caseId}/interventions`] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const addActionMutation = useMutation({
    mutationFn: async () => {
      const actionRes = await apiRequest("POST", `/api/cases/${caseId}/actions`, {
        notes: actionNotes,
        recommendations: actionRecs,
        actionType: "counselor_action",
      });

      if (wantsMeeting && meetingDate) {
        const staffNames = selectedStaffIds.map((id) => {
          const s = schoolStaff?.find((st) => st.userId === id);
          return s ? s.fullName : id;
        });
        const allParticipants = [...staffNames];
        if (meetingParentEmail) allParticipants.push(meetingParentEmail);

        await apiRequest("POST", "/api/meetings", {
          caseId: parseInt(caseId!),
          meetingType: meetingType,
          meetingDate: new Date(meetingDate).toISOString(),
          location: meetingLocation || null,
          participants: allParticipants.length > 0 ? allParticipants : null,
          staffParticipantIds: selectedStaffIds.length > 0 ? selectedStaffIds : null,
          parentEmail: meetingParentEmail || null,
          agenda: meetingAgenda || null,
        });
      }

      return actionRes;
    },
    onSuccess: () => {
      toast({ title: wantsMeeting ? "Action added and meeting scheduled" : "Action added successfully" });
      setActionNotes("");
      setActionRecs("");
      setShowActionDialog(false);
      setWantsMeeting(false);
      setMeetingDate("");
      setMeetingLocation("");
      setMeetingAgenda("");
      setMeetingType("parent_meeting");
      setMeetingParentEmail("");
      setSelectedStaffIds([]);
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
      toast({ title: "Case submitted for VP Operations review" });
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

  const [, navigate] = useLocation();

  const deleteCaseMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/cases/${caseId}`);
    },
    onSuccess: () => {
      toast({ title: "Case deleted successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/cases"] });
      navigate("/cases");
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const saveMinutesMutation = useMutation({
    mutationFn: async () => {
      if (!editingMinutesMeetingId) return;
      await apiRequest("POST", `/api/meetings/${editingMinutesMeetingId}/minutes`, {
        minutes: minutesText,
      });
    },
    onSuccess: () => {
      toast({ title: "Meeting minutes saved" });
      setMinutesText("");
      setEditingMinutesMeetingId(null);
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const reassignMutation = useMutation({
    mutationFn: async (newCounselorId: string) => {
      await apiRequest("POST", `/api/cases/${caseId}/reassign`, { newCounselorId });
    },
    onSuccess: () => {
      toast({ title: "Case reassigned successfully" });
      setShowReassignDialog(false);
      setSelectedCounselorId("");
      queryClient.invalidateQueries({ queryKey: ["/api/cases", caseId] });
      queryClient.invalidateQueries({ queryKey: ["/api/cases"] });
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

  const { case: c, student, actions, meetings, approvals: caseApprovals, reporterName, reporterRole, counselorName, counselorRole } = caseData;
  const role = profile?.role || "teacher";
  const isCounselor = role === "counselor";
  const isManagement = ["principal", "vp_academic", "vp_operations", "super_admin"].includes(role);
  const canReassign = ["counselor", "vp_operations", "principal", "super_admin"].includes(role) && c.status !== "closed";
  const counselorsList = schoolStaff?.filter((s) => s.role === "counselor") || [];

  const hasMeetings = meetings.length > 0;
  const allMinutesRecorded = hasMeetings ? meetings.every((m) => m.minutes && m.minutes.trim().length > 0) : true;
  const pendingMinutes = meetings.filter((m) => !m.minutes || m.minutes.trim().length === 0);
  const canSubmitForReview = c.status === "counselor_review" && actions.length > 0 && allMinutesRecorded;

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
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" asChild>
            <a href={`/api/cases/${caseId}/report`} target="_blank" data-testid="button-download-report">
              <Download className="mr-2 h-4 w-4" /> Report
            </a>
          </Button>
          {profile?.role === "super_admin" && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm" data-testid="button-delete-case">
                  <Trash2 className="mr-2 h-4 w-4" /> Delete
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Case</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete case {c.ticketId} and all related actions, meetings, approvals, and notifications. This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => deleteCaseMutation.mutate()}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    data-testid="button-confirm-delete-case"
                  >
                    Delete Case
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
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
              {c.resolutionNotes && (
                <>
                  <Separator />
                  <div>
                    <span className="text-xs text-muted-foreground font-medium">Resolution Notes:</span>
                    <p className="text-sm text-foreground mt-1">{c.resolutionNotes}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
              <CardTitle className="text-base">Counselor Actions & Timeline</CardTitle>
              {isCounselor && c.status !== "closed" && (
                <Dialog open={showActionDialog} onOpenChange={setShowActionDialog}>
                  <DialogTrigger asChild>
                    <Button size="sm" data-testid="button-add-action">
                      <Plus className="mr-1 h-3 w-3" /> Add Action
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>Add Counselor Action</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-2">
                      <div>
                        <label className="text-sm font-medium text-foreground">Action Notes</label>
                        <Textarea
                          value={actionNotes}
                          onChange={(e) => setActionNotes(e.target.value)}
                          placeholder="Describe actions taken with the student..."
                          className="mt-1 min-h-[100px] resize-none"
                          data-testid="textarea-action-notes"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium text-foreground">Recommendations</label>
                        <Textarea
                          value={actionRecs}
                          onChange={(e) => setActionRecs(e.target.value)}
                          placeholder="Any recommendations for follow-up..."
                          className="mt-1 resize-none"
                          data-testid="textarea-recommendations"
                        />
                      </div>

                      <Separator />

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-medium text-foreground">Schedule a Meeting</p>
                          <p className="text-xs text-muted-foreground">Optionally arrange a meeting with parent/student</p>
                        </div>
                        <Switch
                          checked={wantsMeeting}
                          onCheckedChange={setWantsMeeting}
                          data-testid="switch-schedule-meeting"
                        />
                      </div>

                      {wantsMeeting && (
                        <div className="space-y-3 p-3 rounded-md border bg-muted/20">
                          <div>
                            <label className="text-sm font-medium text-foreground">Meeting Type</label>
                            <Select value={meetingType} onValueChange={setMeetingType}>
                              <SelectTrigger className="mt-1" data-testid="select-meeting-type">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="parent_meeting">Parent Meeting</SelectItem>
                                <SelectItem value="student_meeting">Student Meeting</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <label className="text-sm font-medium text-foreground">Meeting Date & Time</label>
                            <Input
                              type="datetime-local"
                              value={meetingDate}
                              onChange={(e) => setMeetingDate(e.target.value)}
                              className="mt-1"
                              data-testid="input-meeting-date"
                            />
                          </div>
                          <div>
                            <label className="text-sm font-medium text-foreground">Location</label>
                            <Input
                              value={meetingLocation}
                              onChange={(e) => setMeetingLocation(e.target.value)}
                              placeholder="e.g., School Office Room 2"
                              className="mt-1"
                              data-testid="input-meeting-location"
                            />
                          </div>
                          <div>
                            <label className="text-sm font-medium text-foreground">Staff Participants</label>
                            <div className="mt-1 space-y-2">
                              <div className="flex flex-wrap gap-1">
                                {selectedStaffIds.map((id) => {
                                  const s = schoolStaff?.find((st) => st.userId === id);
                                  return (
                                    <Badge key={id} variant="secondary" className="text-xs">
                                      {s?.fullName || id}
                                      <button
                                        type="button"
                                        className="ml-1 text-muted-foreground"
                                        onClick={() => setSelectedStaffIds((prev) => prev.filter((x) => x !== id))}
                                        data-testid={`button-remove-staff-${id}`}
                                      >
                                        x
                                      </button>
                                    </Badge>
                                  );
                                })}
                              </div>
                              <Select
                                value=""
                                onValueChange={(val) => {
                                  if (val && !selectedStaffIds.includes(val)) {
                                    setSelectedStaffIds((prev) => [...prev, val]);
                                  }
                                }}
                              >
                                <SelectTrigger data-testid="select-staff-participant">
                                  <SelectValue placeholder="Add staff member..." />
                                </SelectTrigger>
                                <SelectContent>
                                  {schoolStaff?.filter((s) => !selectedStaffIds.includes(s.userId)).map((s) => (
                                    <SelectItem key={s.userId} value={s.userId}>
                                      {s.fullName} ({s.role.replace(/_/g, " ")})
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <div>
                            <label className="text-sm font-medium text-foreground">Parent Email</label>
                            <Input
                              type="email"
                              value={meetingParentEmail}
                              onChange={(e) => setMeetingParentEmail(e.target.value)}
                              placeholder="parent@example.com"
                              className="mt-1"
                              data-testid="input-meeting-parent-email"
                            />
                          </div>
                          <div>
                            <label className="text-sm font-medium text-foreground">Agenda</label>
                            <Textarea
                              value={meetingAgenda}
                              onChange={(e) => setMeetingAgenda(e.target.value)}
                              placeholder="Discussion topics..."
                              className="mt-1 resize-none"
                              data-testid="textarea-meeting-agenda"
                            />
                          </div>
                        </div>
                      )}

                      <Button
                        onClick={() => addActionMutation.mutate()}
                        disabled={addActionMutation.isPending || !actionNotes.trim() || (wantsMeeting && !meetingDate)}
                        className="w-full"
                        data-testid="button-submit-action"
                      >
                        {addActionMutation.isPending ? "Saving..." : wantsMeeting ? "Save Action & Schedule Meeting" : "Save Action"}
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
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <Badge variant="secondary" className="text-xs capitalize">
                          {a.actionType.replace(/_/g, " ")}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {a.createdAt ? format(new Date(a.createdAt), "MMM d, yyyy h:mm a") : ""}
                        </span>
                        {a.actionByName && (
                          <span className="text-xs text-muted-foreground" data-testid={`text-action-by-${a.id}`}>
                            by {a.actionByName}{a.actionByRole ? ` (${a.actionByRole.replace(/_/g, " ")})` : ""}
                          </span>
                        )}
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
                <CardTitle className="text-base flex items-center gap-2">
                  <Calendar className="h-4 w-4" /> Meetings ({meetings.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y">
                  {meetings.map((m) => (
                    <div key={m.id} className="px-6 py-4">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <Calendar className="h-4 w-4 text-chart-1" />
                        <span className="text-sm font-medium text-foreground">
                          {format(new Date(m.meetingDate), "MMM d, yyyy h:mm a")}
                        </span>
                        <Badge variant="secondary" className="text-xs capitalize">
                          {(m as any).meetingType === "student_meeting" ? "Student Meeting" : "Parent Meeting"}
                        </Badge>
                        <Badge variant="secondary" className="text-xs capitalize">{m.status}</Badge>
                        {m.minutes ? (
                          <Badge className="bg-chart-2/10 text-chart-2 text-xs">Minutes Recorded</Badge>
                        ) : (
                          <Badge className="bg-chart-5/10 text-chart-5 text-xs">Minutes Pending</Badge>
                        )}
                      </div>
                      {m.location && (
                        <p className="text-xs text-muted-foreground mb-1">Location: {m.location}</p>
                      )}
                      {m.participants && m.participants.length > 0 && (
                        <p className="text-xs text-muted-foreground mb-1">Participants: {m.participants.join(", ")}</p>
                      )}
                      {m.agenda && (
                        <p className="text-xs text-muted-foreground mb-2">Agenda: {m.agenda}</p>
                      )}
                      {editingMinutesMeetingId === m.id ? (
                        <div className="mt-2 space-y-2">
                          <Textarea
                            value={minutesText}
                            onChange={(e) => setMinutesText(e.target.value)}
                            placeholder={"Attendees:\n- \n\nKey Discussion Points:\n- \n\nAction Items:\n- \n\nNext Steps:\n- "}
                            className="min-h-[160px] resize-none font-mono text-xs"
                            data-testid={`textarea-minutes-${m.id}`}
                          />
                          <p className="text-xs text-muted-foreground">Use structured sections: Attendees, Key Discussion Points, Action Items, Next Steps</p>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => saveMinutesMutation.mutate()}
                              disabled={saveMinutesMutation.isPending || !minutesText.trim()}
                              data-testid={`button-save-minutes-${m.id}`}
                            >
                              {saveMinutesMutation.isPending ? "Saving..." : m.minutes ? "Update Minutes" : "Save Minutes"}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setEditingMinutesMeetingId(null); setMinutesText(""); }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : m.minutes ? (
                        <div className="mt-2">
                          <div className="p-3 rounded-md bg-muted/30">
                            <p className="text-xs font-medium text-muted-foreground mb-1">Meeting Minutes:</p>
                            <p className="text-sm text-foreground whitespace-pre-wrap">{m.minutes}</p>
                          </div>
                          {isCounselor && !["pending_academic_approval", "approved", "closed"].includes(c.status) && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="mt-2"
                              onClick={() => { setEditingMinutesMeetingId(m.id); setMinutesText(m.minutes || ""); }}
                              data-testid={`button-edit-minutes-${m.id}`}
                            >
                              <FileText className="mr-1 h-3 w-3" /> Edit Minutes
                            </Button>
                          )}
                        </div>
                      ) : isCounselor && !["pending_academic_approval", "approved", "closed"].includes(c.status) ? (
                        <div className="mt-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => { setEditingMinutesMeetingId(m.id); setMinutesText(""); }}
                            data-testid={`button-record-minutes-${m.id}`}
                          >
                            <MessageSquare className="mr-1 h-3 w-3" /> Record Minutes
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <CardTitle className="text-base flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4" /> Interventions ({interventionsList?.length || 0})
                </CardTitle>
                {isCounselor && !["approved", "closed"].includes(c.status) && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowInterventionForm(!showInterventionForm)}
                    data-testid="button-add-intervention"
                  >
                    <Plus className="h-3 w-3 mr-1" /> Document Intervention
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {showInterventionForm && (
                <div className="space-y-3 mb-4 p-4 rounded-md border bg-muted/20">
                  <div>
                    <label className="text-sm font-medium text-foreground">Intervention Type</label>
                    <Select value={interventionType} onValueChange={setInterventionType}>
                      <SelectTrigger className="mt-1" data-testid="select-intervention-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="counseling_session">Counseling Session</SelectItem>
                        <SelectItem value="behavioral_contract">Behavioral Contract</SelectItem>
                        <SelectItem value="mentoring">Mentoring</SelectItem>
                        <SelectItem value="conflict_resolution">Conflict Resolution</SelectItem>
                        <SelectItem value="academic_support">Academic Support</SelectItem>
                        <SelectItem value="parent_conference">Parent Conference</SelectItem>
                        <SelectItem value="peer_mediation">Peer Mediation</SelectItem>
                        <SelectItem value="referral">External Referral</SelectItem>
                        <SelectItem value="follow_up">Follow-up Check</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Description</label>
                    <Textarea
                      value={interventionDesc}
                      onChange={(e) => setInterventionDesc(e.target.value)}
                      placeholder="Describe the intervention conducted..."
                      className="mt-1 min-h-[100px]"
                      data-testid="textarea-intervention-desc"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Outcome (optional)</label>
                    <Textarea
                      value={interventionOutcome}
                      onChange={(e) => setInterventionOutcome(e.target.value)}
                      placeholder="What was the result or outcome..."
                      className="mt-1"
                      data-testid="textarea-intervention-outcome"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Follow-up Date (optional)</label>
                    <Input
                      type="datetime-local"
                      value={interventionFollowUp}
                      onChange={(e) => setInterventionFollowUp(e.target.value)}
                      className="mt-1"
                      data-testid="input-intervention-followup"
                    />
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      onClick={() => addInterventionMutation.mutate()}
                      disabled={!interventionDesc || addInterventionMutation.isPending}
                      data-testid="button-submit-intervention"
                    >
                      {addInterventionMutation.isPending ? "Saving..." : "Save Intervention"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setShowInterventionForm(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {interventionsLoading ? (
                <div className="text-sm text-muted-foreground">Loading interventions...</div>
              ) : interventionsList && interventionsList.length > 0 ? (
                <div className="space-y-3">
                  {interventionsList.map((inv: any) => (
                    <div key={inv.id} className="rounded-md border p-3" data-testid={`intervention-${inv.id}`}>
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <Badge variant="secondary" className="text-xs capitalize">
                          {inv.interventionType.replace(/_/g, " ")}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          by {inv.createdByName}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(inv.createdAt), "MMM d, yyyy h:mm a")}
                        </span>
                      </div>
                      <p className="text-sm text-foreground whitespace-pre-wrap">{inv.description}</p>
                      {inv.outcome && (
                        <div className="mt-2">
                          <p className="text-xs font-medium text-muted-foreground">Outcome:</p>
                          <p className="text-sm text-foreground">{inv.outcome}</p>
                        </div>
                      )}
                      {inv.followUpDate && (
                        <p className="text-xs text-chart-1 mt-1">
                          Follow-up: {format(new Date(inv.followUpDate), "MMM d, yyyy")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No interventions documented yet.</p>
              )}
            </CardContent>
          </Card>

          {caseApprovals.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">VP Operations Decisions</CardTitle>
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
                  {student.fullName}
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
              {student.parentEmail && (
                <div>
                  <span className="text-muted-foreground">Parent Email: </span>
                  <span className="font-medium text-foreground">{student.parentEmail}</span>
                </div>
              )}
              {student.parentPhone && (
                <div>
                  <span className="text-muted-foreground">Parent Phone: </span>
                  <span className="font-medium text-foreground">{student.parentPhone}</span>
                </div>
              )}
              <Separator />
              <Link href={`/student-history?id=${student.studentId}`}>
                <Button variant="outline" size="sm" className="w-full mt-1" data-testid="button-view-portfolio">
                  <User className="mr-1 h-3 w-3" /> View Student Portfolio
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4" /> Reported By
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div>
                <span className="text-muted-foreground">Name: </span>
                <span className="font-medium text-foreground" data-testid="text-reporter-name">
                  {reporterName}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Role: </span>
                <span className="font-medium text-foreground capitalize" data-testid="text-reporter-role">
                  {reporterRole.replace(/_/g, " ")}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="h-4 w-4" /> Assigned Counselor
              </CardTitle>
              {canReassign && (
                <Dialog open={showReassignDialog} onOpenChange={setShowReassignDialog}>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline" data-testid="button-reassign-case">
                      <RefreshCw className="mr-1 h-3 w-3" /> Reassign
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Reassign Case to Counselor</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-2">
                      <div>
                        <label className="text-sm font-medium text-foreground">Select Counselor</label>
                        <Select value={selectedCounselorId} onValueChange={setSelectedCounselorId}>
                          <SelectTrigger className="mt-1" data-testid="select-reassign-counselor">
                            <SelectValue placeholder="Choose a counselor..." />
                          </SelectTrigger>
                          <SelectContent>
                            {counselorsList.map((cs) => (
                              <SelectItem key={cs.userId} value={cs.userId} data-testid={`option-counselor-${cs.userId}`}>
                                {cs.fullName} ({cs.staffId})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        className="w-full"
                        disabled={!selectedCounselorId || reassignMutation.isPending}
                        onClick={() => reassignMutation.mutate(selectedCounselorId)}
                        data-testid="button-confirm-reassign"
                      >
                        {reassignMutation.isPending ? "Reassigning..." : "Confirm Reassignment"}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {counselorName ? (
                <>
                  <div>
                    <span className="text-muted-foreground">Name: </span>
                    <span className="font-medium text-foreground" data-testid="text-counselor-name">
                      {counselorName}
                    </span>
                  </div>
                  {counselorRole && (
                    <div>
                      <span className="text-muted-foreground">Role: </span>
                      <span className="font-medium text-foreground capitalize" data-testid="text-counselor-role">
                        {counselorRole.replace(/_/g, " ")}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-muted-foreground italic" data-testid="text-no-counselor">No counselor assigned yet</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4" /> Workflow Status
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <div className={`h-2 w-2 rounded-full ${c.status !== "open" ? "bg-chart-2" : "bg-chart-3 animate-pulse"}`} />
                  <span className={c.status === "open" ? "font-medium text-foreground" : "text-muted-foreground"}>Case Opened</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`h-2 w-2 rounded-full ${actions.length > 0 ? "bg-chart-2" : c.status === "counselor_review" ? "bg-chart-3 animate-pulse" : "bg-muted"}`} />
                  <span className={c.status === "counselor_review" ? "font-medium text-foreground" : "text-muted-foreground"}>Counselor Action</span>
                </div>
                {hasMeetings && (
                  <div className="flex items-center gap-2">
                    <div className={`h-2 w-2 rounded-full ${allMinutesRecorded ? "bg-chart-2" : "bg-chart-5 animate-pulse"}`} />
                    <span className={!allMinutesRecorded ? "font-medium text-foreground" : "text-muted-foreground"}>
                      Meeting Minutes {allMinutesRecorded ? "Recorded" : `(${pendingMinutes.length} pending)`}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <div className={`h-2 w-2 rounded-full ${c.status === "approved" || c.status === "closed" ? "bg-chart-2" : c.status === "pending_academic_approval" ? "bg-chart-3 animate-pulse" : "bg-muted"}`} />
                  <span className={c.status === "pending_academic_approval" ? "font-medium text-foreground" : "text-muted-foreground"}>VP Operations Review</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`h-2 w-2 rounded-full ${c.status === "closed" ? "bg-chart-2" : "bg-muted"}`} />
                  <span className={c.status === "closed" ? "font-medium text-foreground" : "text-muted-foreground"}>Case Closed</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {isCounselor && c.status === "counselor_review" && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Send className="h-4 w-4" /> Submit for Review
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {!canSubmitForReview && (
                  <div className="text-xs space-y-1">
                    {actions.length === 0 && (
                      <p className="text-chart-5 flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Add at least one counselor action
                      </p>
                    )}
                    {hasMeetings && !allMinutesRecorded && (
                      <p className="text-chart-5 flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Record all meeting minutes ({pendingMinutes.length} pending)
                      </p>
                    )}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Forward this case to VP Operations for final review and closure approval.
                </p>
                <Button
                  onClick={() => submitForApprovalMutation.mutate()}
                  disabled={submitForApprovalMutation.isPending || !canSubmitForReview}
                  className="w-full"
                  data-testid="button-submit-approval"
                >
                  {submitForApprovalMutation.isPending ? "Submitting..." : "Submit to VP Operations"}
                </Button>
              </CardContent>
            </Card>
          )}

          {isManagement && (c.status === "pending_academic_approval" || c.status === "approved") && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">VP Operations Decision</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {c.status === "pending_academic_approval" && (
                  <>
                    <div className="text-xs space-y-1 text-muted-foreground">
                      <p>Actions: {actions.length} recorded</p>
                      <p>Meetings: {meetings.length > 0 ? `${meetings.length} (${allMinutesRecorded ? "all minutes recorded" : "pending minutes"})` : "None"}</p>
                    </div>
                    <Textarea
                      value={approvalComment}
                      onChange={(e) => setApprovalComment(e.target.value)}
                      placeholder="Add review comments..."
                      className="resize-none"
                      data-testid="textarea-approval-comment"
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
                  </>
                )}
                {c.status === "approved" && (
                  <>
                    <Textarea
                      value={approvalComment}
                      onChange={(e) => setApprovalComment(e.target.value)}
                      placeholder="Final resolution notes..."
                      className="resize-none"
                      data-testid="textarea-resolution-notes"
                    />
                    <Button
                      onClick={() => closeMutation.mutate()}
                      disabled={closeMutation.isPending}
                      className="w-full"
                      data-testid="button-close-case"
                    >
                      <CheckCircle className="mr-1 h-3 w-3" /> Close Case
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
