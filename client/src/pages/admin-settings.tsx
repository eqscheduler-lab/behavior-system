import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Settings, Upload, School, Bell, Shield, Users, Trash2 } from "lucide-react";
import { useState, useEffect } from "react";
import type { School as SchoolType, EscalationRule, CounselorAssignment } from "@shared/schema";

export default function AdminSettingsPage() {
  const { toast } = useToast();

  const { data: school, isLoading } = useQuery<SchoolType>({
    queryKey: ["/api/schools/current"],
  });

  const { data: escalationRules } = useQuery<EscalationRule[]>({
    queryKey: ["/api/admin/escalation-rules"],
  });

  const [schoolName, setSchoolName] = useState("");
  const [schoolLocation, setSchoolLocation] = useState("");

  const { data: staffList } = useQuery<{ userId: string; fullName: string; role: string }[]>({
    queryKey: ["/api/staff/school-list"],
  });

  const { data: counselorAssignments } = useQuery<(CounselorAssignment & { counselorName: string })[]>({
    queryKey: ["/api/admin/counselor-assignments"],
  });

  const [newRuleSeverity, setNewRuleSeverity] = useState("high");
  const [newRuleHours, setNewRuleHours] = useState("48");

  const [assignGrade, setAssignGrade] = useState("");
  const [assignCounselorId, setAssignCounselorId] = useState("");

  const counselors = staffList?.filter((s) => s.role === "counselor") || [];

  const addAssignmentMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/admin/counselor-assignments", {
        counselorUserId: assignCounselorId,
        grade: assignGrade,
      });
    },
    onSuccess: () => {
      toast({ title: "Counselor assigned to grade" });
      setAssignGrade("");
      setAssignCounselorId("");
      queryClient.invalidateQueries({ queryKey: ["/api/admin/counselor-assignments"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteAssignmentMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/counselor-assignments/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Assignment removed" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/counselor-assignments"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  useEffect(() => {
    if (school) {
      setSchoolName(school.name);
      setSchoolLocation(school.location || "");
    }
  }, [school]);

  const updateSchoolMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("PATCH", "/api/admin/school", {
        name: schoolName,
        location: schoolLocation,
      });
    },
    onSuccess: () => {
      toast({ title: "School updated" });
      queryClient.invalidateQueries({ queryKey: ["/api/schools/current"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const addRuleMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/admin/escalation-rules", {
        severity: newRuleSeverity,
        hoursThreshold: parseInt(newRuleHours),
        notifyRoles: ["principal", "vp_academic"],
      });
    },
    onSuccess: () => {
      toast({ title: "Escalation rule added" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/escalation-rules"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-foreground">System Settings</h1>
        <p className="text-sm text-muted-foreground">Configure school and system settings</p>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <School className="h-4 w-4" /> School Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium text-foreground">School Name</label>
            <Input
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="mt-1"
              data-testid="input-settings-school-name"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground">Location</label>
            <Input
              value={schoolLocation}
              onChange={(e) => setSchoolLocation(e.target.value)}
              className="mt-1"
              data-testid="input-settings-school-location"
            />
          </div>
          <Button
            onClick={() => updateSchoolMutation.mutate()}
            disabled={updateSchoolMutation.isPending}
            data-testid="button-save-school-settings"
          >
            {updateSchoolMutation.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="h-4 w-4" /> Escalation Rules
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {escalationRules && escalationRules.length > 0 && (
            <div className="space-y-2 mb-4">
              {escalationRules.map((rule) => (
                <div
                  key={rule.id}
                  className="flex items-center justify-between gap-4 rounded-md border p-3 text-sm"
                >
                  <span className="text-foreground capitalize">
                    {rule.severity} severity
                  </span>
                  <span className="text-muted-foreground">
                    Escalate after {rule.hoursThreshold} hours
                  </span>
                </div>
              ))}
            </div>
          )}
          <Separator />
          <p className="text-sm text-muted-foreground">Add new escalation rule</p>
          <div className="flex gap-3 flex-wrap">
            <Select value={newRuleSeverity} onValueChange={setNewRuleSeverity}>
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
              </SelectContent>
            </Select>
            <Input
              type="number"
              value={newRuleHours}
              onChange={(e) => setNewRuleHours(e.target.value)}
              placeholder="Hours"
              className="w-[120px]"
            />
            <Button
              onClick={() => addRuleMutation.mutate()}
              disabled={addRuleMutation.isPending}
              data-testid="button-add-escalation-rule"
            >
              Add Rule
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" /> Counselor Grade Assignments
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Assign counselors to specific grades for automatic case routing. When a case is created for a student, it will be auto-assigned to the counselor handling that grade.
          </p>
          {counselorAssignments && counselorAssignments.length > 0 && (
            <div className="space-y-2 mb-4">
              {counselorAssignments.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-4 rounded-md border p-3 text-sm flex-wrap"
                  data-testid={`assignment-row-${a.id}`}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary">{a.grade}</Badge>
                    <span className="text-foreground">{a.counselorName}</span>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteAssignmentMutation.mutate(a.id)}
                    disabled={deleteAssignmentMutation.isPending}
                    data-testid={`button-delete-assignment-${a.id}`}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
          <Separator />
          <p className="text-sm text-muted-foreground">Add new assignment</p>
          <div className="flex gap-3 flex-wrap">
            <Input
              value={assignGrade}
              onChange={(e) => setAssignGrade(e.target.value)}
              placeholder="Grade (e.g. 10)"
              className="w-[140px]"
              data-testid="input-assignment-grade"
            />
            <Select value={assignCounselorId} onValueChange={setAssignCounselorId}>
              <SelectTrigger className="w-[200px]" data-testid="select-assignment-counselor">
                <SelectValue placeholder="Select counselor" />
              </SelectTrigger>
              <SelectContent>
                {counselors.map((c) => (
                  <SelectItem key={c.userId} value={c.userId}>
                    {c.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={() => addAssignmentMutation.mutate()}
              disabled={!assignGrade || !assignCounselorId || addAssignmentMutation.isPending}
              data-testid="button-add-assignment"
            >
              Assign
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
