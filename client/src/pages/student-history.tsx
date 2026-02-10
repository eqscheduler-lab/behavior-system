import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Search, User, FileText, Clock, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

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

export default function StudentHistoryPage() {
  const [searchId, setSearchId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [searched, setSearched] = useState(false);
  const { toast } = useToast();

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchId.trim()) {
      toast({ title: "Please enter a student ID", variant: "destructive" });
      return;
    }

    setIsLoading(true);
    setSearched(true);
    try {
      const res = await fetch(`/api/students/history/${encodeURIComponent(searchId.trim())}`, {
        credentials: "include",
      });
      if (!res.ok) {
        if (res.status === 404) {
          setResult(null);
        } else {
          toast({ title: "Error searching student history", variant: "destructive" });
          setResult(null);
        }
        return;
      }
      const data = await res.json();
      setResult(data);
    } catch (error) {
      toast({ title: "Connection error", variant: "destructive" });
      setResult(null);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Student Case History</h1>
        <p className="text-sm text-muted-foreground">
          Search by student ID to view all cases and history
        </p>
      </div>

      <Card>
        <CardContent className="p-4">
          <form onSubmit={handleSearch} className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Enter student ID (e.g., STU-001)"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                className="pl-9"
                data-testid="input-student-history-search"
              />
            </div>
            <Button type="submit" disabled={isLoading} data-testid="button-search-history">
              {isLoading ? "Searching..." : "Search"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {isLoading && (
        <div className="space-y-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-48" />
        </div>
      )}

      {!isLoading && searched && !result && (
        <Card>
          <CardContent className="p-12 text-center">
            <User className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No student found with ID "{searchId}"</p>
            <p className="text-xs text-muted-foreground mt-1">
              Check the student ID and try again
            </p>
          </CardContent>
        </Card>
      )}

      {!isLoading && result && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4" />
                Student Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Name</p>
                  <p className="text-sm font-medium text-foreground" data-testid="text-student-name">
                    {result.student.firstName} {result.student.lastName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Student ID</p>
                  <p className="text-sm font-medium text-foreground" data-testid="text-student-id">
                    {result.student.studentId}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Grade / Section</p>
                  <p className="text-sm font-medium text-foreground">
                    Grade {result.student.grade} - {result.student.classSection}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">School</p>
                  <p className="text-sm font-medium text-foreground">
                    {result.school?.name || "N/A"}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3 mt-4 pt-4 border-t">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10">
                    <FileText className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total Cases</p>
                    <p className="text-lg font-bold text-foreground" data-testid="text-total-cases">
                      {result.totalCases}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-chart-3/10">
                    <Clock className="h-4 w-4 text-chart-3" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Open Cases</p>
                    <p className="text-lg font-bold text-foreground">{result.openCases}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-chart-2/10">
                    <AlertTriangle className="h-4 w-4 text-chart-2" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Closed Cases</p>
                    <p className="text-lg font-bold text-foreground">{result.closedCases}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Case History ({result.totalCases})</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {result.cases.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-muted-foreground">No cases found for this student</p>
                </div>
              ) : (
                <div className="divide-y">
                  {result.cases.map((c: any) => (
                    <Link
                      key={c.id}
                      href={`/cases/${c.id}`}
                      className="flex items-center gap-4 px-6 py-4 hover-elevate"
                      data-testid={`link-history-case-${c.id}`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="text-xs font-mono text-muted-foreground">
                            {c.ticketId}
                          </span>
                          <Badge className={`text-xs ${severityColors[c.severity]}`}>
                            {c.severity}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {c.caseType}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-foreground truncate">
                          {c.title}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Created: {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "N/A"}
                          {c.closedAt && ` | Closed: ${new Date(c.closedAt).toLocaleDateString()}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        {c.escalated && (
                          <Badge className="bg-destructive/10 text-destructive text-xs">
                            Escalated
                          </Badge>
                        )}
                        <Badge className={`text-xs ${statusColors[c.status]}`}>
                          {statusLabels[c.status]}
                        </Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
