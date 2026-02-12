import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  Legend,
} from "recharts";
import {
  Building2,
  Users,
  GraduationCap,
  FileText,
  TrendingUp,
  CheckCircle,
  Clock,
} from "lucide-react";

const CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

type SchoolAnalytics = {
  school: { id: number; name: string; location: string | null };
  analytics: {
    totalOpen: number;
    totalClosed: number;
    avgResolutionDays: number;
    totalEscalated: number;
    bySeverity: Array<{ name: string; value: number }>;
    byType: Array<{ name: string; value: number }>;
    trend: Array<{ month: string; opened: number; closed: number }>;
    meetingStats: { total: number; completed: number; pending: number };
  };
  studentCount: number;
  staffCount: number;
};

export default function DirectoratePage() {
  const { data: perSchool, isLoading } = useQuery<SchoolAnalytics[]>({
    queryKey: ["/api/cross-campus/per-school-analytics"],
  });

  const { data: overallAnalytics } = useQuery<any>({
    queryKey: ["/api/analytics"],
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-64" />)}
        </div>
      </div>
    );
  }

  if (!perSchool) return null;

  const totalStudents = perSchool.reduce((s, p) => s + p.studentCount, 0);
  const totalStaff = perSchool.reduce((s, p) => s + p.staffCount, 0);
  const totalCases = perSchool.reduce((s, p) => s + p.analytics.totalOpen + p.analytics.totalClosed, 0);
  const totalOpen = perSchool.reduce((s, p) => s + p.analytics.totalOpen, 0);

  const schoolComparison = perSchool.map((p) => ({
    name: p.school.name.length > 15 ? p.school.name.substring(0, 15) + "..." : p.school.name,
    fullName: p.school.name,
    open: p.analytics.totalOpen,
    closed: p.analytics.totalClosed,
    students: p.studentCount,
    staff: p.staffCount,
  }));

  const schoolSeverity = perSchool.map((p) => {
    const obj: any = {
      name: p.school.name.length > 15 ? p.school.name.substring(0, 15) + "..." : p.school.name,
    };
    p.analytics.bySeverity.forEach((s) => {
      obj[s.name] = s.value;
    });
    return obj;
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Directorate Overview</h1>
        <p className="text-sm text-muted-foreground">
          Cross-campus analytics and system-wide performance
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Total Schools</p>
                <p className="text-2xl font-bold text-foreground" data-testid="text-total-schools">
                  {perSchool.length}
                </p>
              </div>
              <Building2 className="h-5 w-5 text-chart-4" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Total Students</p>
                <p className="text-2xl font-bold text-foreground" data-testid="text-total-students">
                  {totalStudents}
                </p>
              </div>
              <GraduationCap className="h-5 w-5 text-chart-2" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Total Cases</p>
                <p className="text-2xl font-bold text-foreground" data-testid="text-total-cases">
                  {totalCases}
                </p>
              </div>
              <FileText className="h-5 w-5 text-chart-1" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Open Cases</p>
                <p className="text-2xl font-bold text-foreground">{totalOpen}</p>
              </div>
              <TrendingUp className="h-5 w-5 text-chart-3" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Cases by School</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={schoolComparison}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "6px",
                      fontSize: 12,
                    }}
                  />
                  <Legend />
                  <Bar dataKey="open" fill={CHART_COLORS[2]} name="Open" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="closed" fill={CHART_COLORS[1]} name="Closed" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {overallAnalytics && (
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base">Overall Case Trends</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overallAnalytics.trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "6px",
                        fontSize: 12,
                      }}
                    />
                    <Legend />
                    <Area type="monotone" dataKey="opened" stackId="1" fill={CHART_COLORS[2]} stroke={CHART_COLORS[2]} fillOpacity={0.3} />
                    <Area type="monotone" dataKey="closed" stackId="2" fill={CHART_COLORS[1]} stroke={CHART_COLORS[1]} fillOpacity={0.3} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Severity Distribution by School</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={schoolSeverity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "6px",
                      fontSize: 12,
                    }}
                  />
                  <Legend />
                  <Bar dataKey="Low" stackId="a" fill={CHART_COLORS[1]} />
                  <Bar dataKey="Medium" stackId="a" fill={CHART_COLORS[2]} />
                  <Bar dataKey="High" stackId="a" fill={CHART_COLORS[4]} />
                  <Bar dataKey="Critical" stackId="a" fill={CHART_COLORS[0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {overallAnalytics && (
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base">Overall Severity Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={overallAnalytics.bySeverity}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={90}
                      dataKey="value"
                      label={({ name, value }: any) => `${name}: ${value}`}
                    >
                      {overallAnalytics.bySeverity.map((_: any, i: number) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <div>
        <h2 className="text-lg font-semibold text-foreground mb-4">Per-School Summary</h2>
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {perSchool.map((p) => (
            <Card key={p.school.id} data-testid={`card-school-${p.school.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-4">
                  <CardTitle className="text-base truncate">{p.school.name}</CardTitle>
                  <Badge variant="secondary" className="text-xs flex-shrink-0">
                    {p.analytics.totalOpen + p.analytics.totalClosed} cases
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{p.school.location}</p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Students</p>
                      <p className="text-sm font-semibold text-foreground">{p.studentCount}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Staff</p>
                      <p className="text-sm font-semibold text-foreground">{p.staffCount}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-chart-3" />
                    <div>
                      <p className="text-xs text-muted-foreground">Open</p>
                      <p className="text-sm font-semibold text-foreground">{p.analytics.totalOpen}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-chart-2" />
                    <div>
                      <p className="text-xs text-muted-foreground">Closed</p>
                      <p className="text-sm font-semibold text-foreground">{p.analytics.totalClosed}</p>
                    </div>
                  </div>
                </div>
                {p.analytics.avgResolutionDays > 0 && (
                  <div className="mt-3 pt-3 border-t">
                    <p className="text-xs text-muted-foreground">
                      Avg Resolution: <span className="font-medium text-foreground">{p.analytics.avgResolutionDays.toFixed(1)} days</span>
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
