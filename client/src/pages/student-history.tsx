import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Link, useSearch } from "wouter";
import {
  Search,
  User,
  FileText,
  Clock,
  AlertTriangle,
  Phone,
  Mail,
  GraduationCap,
  Building,
  Download,
} from "lucide-react";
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

export default function StudentHistoryPage() {
  const searchString = useSearch();
  const urlParams = new URLSearchParams(searchString);
  const initialId = urlParams.get("id") || "";

  const [searchId, setSearchId] = useState(initialId);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [searched, setSearched] = useState(false);
  const { toast } = useToast();

  const doSearch = async (id: string) => {
    if (!id.trim()) return;
    setIsLoading(true);
    setSearched(true);
    try {
      const res = await fetch(`/api/students/history/${encodeURIComponent(id.trim())}`, {
        credentials: "include",
      });
      if (!res.ok) {
        setResult(null);
        if (res.status !== 404) {
          toast({ title: "Error searching student history", variant: "destructive" });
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

  useEffect(() => {
    if (initialId) {
      doSearch(initialId);
    }
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchId.trim()) {
      toast({ title: "Please enter a student ID", variant: "destructive" });
      return;
    }
    doSearch(searchId);
  };

  const escalatedCount = result?.cases?.filter((c: any) => c.escalated).length || 0;
  const highSevCount = result?.cases?.filter((c: any) => c.severity === "high" || c.severity === "critical").length || 0;

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Student Portfolio</h1>
        <p className="text-sm text-muted-foreground">
          Search by student ID to view complete case history and records for auditing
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
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <GraduationCap className="h-4 w-4" />
                  Student Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Full Name</p>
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
                    <p className="text-xs text-muted-foreground">Academic Year</p>
                    <p className="text-sm font-medium text-foreground">
                      {result.student.academicYear || "N/A"}
                    </p>
                  </div>
                </div>
                <Separator />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex items-center gap-2">
                    <Building className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">School</p>
                      <p className="text-sm font-medium text-foreground">
                        {result.school?.name || "N/A"}
                      </p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Enrollment Status</p>
                    <Badge variant="secondary" className="text-xs capitalize mt-0.5">
                      {result.student.status || "active"}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  Parent / Guardian
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {result.student.parentName && (
                  <div>
                    <p className="text-xs text-muted-foreground">Name</p>
                    <p className="text-sm font-medium text-foreground">{result.student.parentName}</p>
                  </div>
                )}
                {result.student.parentEmail && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Email</p>
                      <p className="text-sm font-medium text-foreground break-all">
                        {result.student.parentEmail}
                      </p>
                    </div>
                  </div>
                )}
                {result.student.parentPhone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Phone</p>
                      <p className="text-sm font-medium text-foreground">
                        {result.student.parentPhone}
                      </p>
                    </div>
                  </div>
                )}
                {!result.student.parentName && !result.student.parentEmail && !result.student.parentPhone && (
                  <p className="text-sm text-muted-foreground">No parent contact information available</p>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 flex-shrink-0">
                  <FileText className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Cases</p>
                  <p className="text-lg font-bold text-foreground" data-testid="text-total-cases">
                    {result.totalCases}
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-chart-3/10 flex-shrink-0">
                  <Clock className="h-4 w-4 text-chart-3" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Open Cases</p>
                  <p className="text-lg font-bold text-foreground">{result.openCases}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-chart-2/10 flex-shrink-0">
                  <AlertTriangle className="h-4 w-4 text-chart-2" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Closed Cases</p>
                  <p className="text-lg font-bold text-foreground">{result.closedCases}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-destructive/10 flex-shrink-0">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Escalated</p>
                  <p className="text-lg font-bold text-foreground">{escalatedCount}</p>
                </div>
              </CardContent>
            </Card>
          </div>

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
                    <div key={c.id} className="px-6 py-4" data-testid={`card-history-case-${c.id}`}>
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-xs font-mono text-muted-foreground">
                              {c.ticketId}
                            </span>
                            <Badge className={`text-xs ${severityColors[c.severity]}`}>
                              {c.severity}
                            </Badge>
                            <Badge variant="secondary" className="text-xs capitalize">
                              {c.caseType}
                            </Badge>
                            {c.escalated && (
                              <Badge className="bg-destructive/10 text-destructive text-xs">
                                Escalated
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm font-medium text-foreground">
                            {c.title}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                            {c.description}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Created: {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "N/A"}
                            {c.closedAt && ` | Closed: ${new Date(c.closedAt).toLocaleDateString()}`}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Badge className={`text-xs ${statusColors[c.status]}`}>
                            {statusLabels[c.status]}
                          </Badge>
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/cases/${c.id}`} data-testid={`link-case-detail-${c.id}`}>
                              View
                            </Link>
                          </Button>
                          <Button variant="ghost" size="icon" asChild>
                            <a href={`/api/cases/${c.id}/report`} target="_blank" data-testid={`button-report-${c.id}`}>
                              <Download className="h-4 w-4" />
                            </a>
                          </Button>
                        </div>
                      </div>
                      {c.resolutionNotes && (
                        <div className="mt-2 p-2 rounded bg-muted/30">
                          <p className="text-xs text-muted-foreground font-medium">Resolution:</p>
                          <p className="text-xs text-foreground">{c.resolutionNotes}</p>
                        </div>
                      )}
                    </div>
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
