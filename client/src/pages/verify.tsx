import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ShieldCheck, ShieldX, AlertTriangle } from "lucide-react";

export default function VerifyPage() {
  const params = useParams<{ ticketId: string }>();
  const ticketId = params.ticketId;

  const { data, isLoading, error } = useQuery<{
    verified: boolean;
    ticketId?: string;
    school?: string;
    status?: string;
    caseType?: string;
    severity?: string;
    createdAt?: string;
    studentName?: string;
    message?: string;
  }>({
    queryKey: ["/api/public/verify", ticketId],
    queryFn: async () => {
      const res = await fetch(`/api/public/verify/${ticketId}`);
      if (!res.ok) throw new Error("Verification failed");
      return res.json();
    },
    enabled: !!ticketId,
  });

  const severityVariant = (severity: string) => {
    const map: Record<string, string> = { low: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200", medium: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200", high: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200", critical: "bg-red-200 text-red-900 dark:bg-red-800 dark:text-red-100" };
    return map[severity] || "";
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md" data-testid="card-verification">
        <CardHeader className="text-center">
          <CardTitle className="text-xl" data-testid="text-verify-title">Document Verification</CardTitle>
          <p className="text-sm text-muted-foreground">BehaviorTrack Report Verification</p>
        </CardHeader>
        <CardContent>
          {isLoading && (
            <div className="flex flex-col items-center gap-3 py-8" data-testid="loader-verification">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Verifying document...</p>
            </div>
          )}

          {error && (
            <div className="flex flex-col items-center gap-3 py-8 text-destructive" data-testid="error-verification">
              <AlertTriangle className="h-10 w-10" />
              <p className="text-sm font-medium">Verification failed. Please try again.</p>
            </div>
          )}

          {data && data.verified && (
            <div className="space-y-4" data-testid="result-verified">
              <div className="flex flex-col items-center gap-2 py-4">
                <ShieldCheck className="h-12 w-12 text-green-600 dark:text-green-400" />
                <p className="font-semibold text-green-700 dark:text-green-400" data-testid="text-verified-status">Document Verified</p>
                <p className="text-xs text-muted-foreground">This is an authentic BehaviorTrack report</p>
              </div>
              <div className="space-y-3 rounded-md border p-4">
                <div className="flex justify-between items-center flex-wrap gap-1">
                  <span className="text-sm text-muted-foreground">Case Number</span>
                  <span className="text-sm font-mono font-medium" data-testid="text-verify-ticketid">{data.ticketId}</span>
                </div>
                <div className="flex justify-between items-center flex-wrap gap-1">
                  <span className="text-sm text-muted-foreground">School</span>
                  <span className="text-sm font-medium" data-testid="text-verify-school">{data.school}</span>
                </div>
                <div className="flex justify-between items-center flex-wrap gap-1">
                  <span className="text-sm text-muted-foreground">Student</span>
                  <span className="text-sm font-medium" data-testid="text-verify-student">{data.studentName}</span>
                </div>
                <div className="flex justify-between items-center flex-wrap gap-1">
                  <span className="text-sm text-muted-foreground">Case Type</span>
                  <span className="text-sm font-medium capitalize" data-testid="text-verify-type">{data.caseType}</span>
                </div>
                <div className="flex justify-between items-center flex-wrap gap-1">
                  <span className="text-sm text-muted-foreground">Severity</span>
                  <Badge className={`no-default-hover-elevate no-default-active-elevate ${severityVariant(data.severity || "")}`} data-testid="badge-verify-severity">{data.severity}</Badge>
                </div>
                <div className="flex justify-between items-center flex-wrap gap-1">
                  <span className="text-sm text-muted-foreground">Status</span>
                  <Badge variant="outline" data-testid="badge-verify-status">{data.status}</Badge>
                </div>
                <div className="flex justify-between items-center flex-wrap gap-1">
                  <span className="text-sm text-muted-foreground">Created</span>
                  <span className="text-sm" data-testid="text-verify-date">{data.createdAt ? new Date(data.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "N/A"}</span>
                </div>
              </div>
            </div>
          )}

          {data && !data.verified && (
            <div className="flex flex-col items-center gap-3 py-8" data-testid="result-not-verified">
              <ShieldX className="h-12 w-12 text-destructive" />
              <p className="font-semibold text-destructive">Document Not Verified</p>
              <p className="text-sm text-muted-foreground text-center">{data.message || "This document could not be verified."}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
