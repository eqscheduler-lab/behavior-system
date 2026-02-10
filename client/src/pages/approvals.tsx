import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  Shield,
  CheckCircle,
  XCircle,
  Clock,
  ArrowRight,
} from "lucide-react";
import { useState } from "react";
import { format } from "date-fns";
import type { Case } from "@shared/schema";

const severityColors: Record<string, string> = {
  low: "bg-chart-2/10 text-chart-2",
  medium: "bg-chart-3/10 text-chart-3",
  high: "bg-chart-5/10 text-chart-5",
  critical: "bg-destructive/10 text-destructive",
};

export default function ApprovalsPage() {
  const { toast } = useToast();
  const [comments, setComments] = useState<Record<number, string>>({});

  const { data: cases, isLoading } = useQuery<Case[]>({
    queryKey: ["/api/cases/pending-approval"],
  });

  const approveMutation = useMutation({
    mutationFn: async ({ caseId, decision }: { caseId: number; decision: string }) => {
      await apiRequest("POST", `/api/cases/${caseId}/approve`, {
        decision,
        comments: comments[caseId] || "",
      });
    },
    onSuccess: () => {
      toast({ title: "Decision recorded" });
      queryClient.invalidateQueries({ queryKey: ["/api/cases/pending-approval"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cases"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Approvals</h1>
        <p className="text-sm text-muted-foreground">
          Review and approve pending cases
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-40" />)}
        </div>
      ) : !cases || cases.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <CheckCircle className="mx-auto mb-3 h-10 w-10 text-chart-2/50" />
            <p className="text-lg font-medium text-foreground">All caught up</p>
            <p className="text-sm text-muted-foreground mt-1">No cases pending your approval</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {cases.map((c) => (
            <Card key={c.id}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-xs font-mono text-muted-foreground">{c.ticketId}</span>
                      <Badge className={`text-xs ${severityColors[c.severity]}`}>
                        {c.severity}
                      </Badge>
                      <span className="text-xs text-muted-foreground capitalize">{c.caseType}</span>
                      {c.escalated && (
                        <Badge className="bg-destructive/10 text-destructive text-xs">Escalated</Badge>
                      )}
                    </div>
                    <p className="text-sm font-medium text-foreground">{c.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                      {c.description}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      <Clock className="inline h-3 w-3 mr-1" />
                      Created {c.createdAt ? format(new Date(c.createdAt), "MMM d, yyyy") : ""}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href={`/cases/${c.id}`}>
                      Details <ArrowRight className="ml-1 h-3 w-3" />
                    </Link>
                  </Button>
                </div>
                <div className="space-y-3">
                  <Textarea
                    value={comments[c.id] || ""}
                    onChange={(e) => setComments((prev) => ({ ...prev, [c.id]: e.target.value }))}
                    placeholder="Add comments (optional)..."
                    className="resize-none text-sm"
                  />
                  <div className="flex gap-2">
                    <Button
                      onClick={() => approveMutation.mutate({ caseId: c.id, decision: "approved" })}
                      disabled={approveMutation.isPending}
                      className="flex-1"
                      data-testid={`button-approve-${c.id}`}
                    >
                      <CheckCircle className="mr-1 h-3 w-3" /> Approve
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => approveMutation.mutate({ caseId: c.id, decision: "rejected" })}
                      disabled={approveMutation.isPending}
                      className="flex-1"
                      data-testid={`button-reject-${c.id}`}
                    >
                      <XCircle className="mr-1 h-3 w-3" /> Request Changes
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
