import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Link } from "wouter";
import { useState } from "react";
import { Plus, Search, Filter } from "lucide-react";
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

const caseTypeLabels: Record<string, string> = {
  behavioral: "Behavioral",
  academic: "Academic",
  attendance: "Attendance",
  bullying: "Bullying",
  disciplinary: "Disciplinary",
  other: "Other",
};

export default function CasesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");

  const { data: cases, isLoading } = useQuery<Case[]>({
    queryKey: ["/api/cases"],
  });

  const filtered = (cases || []).filter((c) => {
    if (search && !c.title.toLowerCase().includes(search.toLowerCase()) && !c.ticketId.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    if (severityFilter !== "all" && c.severity !== severityFilter) return false;
    return true;
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Cases</h1>
          <p className="text-sm text-muted-foreground">
            View and manage all behavior cases
          </p>
        </div>
        <Button asChild data-testid="button-new-case">
          <Link href="/cases/new">
            <Plus className="mr-2 h-4 w-4" /> New Case
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by title or ticket ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
            data-testid="input-search-cases"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]" data-testid="select-status-filter">
            <Filter className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="counselor_review">Counselor Review</SelectItem>
            <SelectItem value="pending_academic_approval">VP Operations Review</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={severityFilter} onValueChange={setSeverityFilter}>
          <SelectTrigger className="w-[140px]" data-testid="select-severity-filter">
            <SelectValue placeholder="Severity" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Severity</SelectItem>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-muted-foreground">No cases found</p>
            </div>
          ) : (
            <div className="divide-y">
              {filtered.map((c) => (
                <Link
                  key={c.id}
                  href={`/cases/${c.id}`}
                  className="flex items-center gap-4 px-6 py-4 hover-elevate"
                  data-testid={`link-case-row-${c.id}`}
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
                        {caseTypeLabels[c.caseType] || c.caseType}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-foreground truncate">
                      {c.title}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                      {c.description}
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
  );
}
