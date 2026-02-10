import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Shield,
  Users,
  BarChart3,
  FileText,
  Clock,
  Bell,
  ArrowRight,
  CheckCircle,
  GraduationCap,
} from "lucide-react";

const features = [
  {
    icon: Shield,
    title: "Secure & Role-Based",
    description:
      "Enterprise-grade RBAC with distinct roles for teachers, counselors, and administration. Every action is audit-logged.",
  },
  {
    icon: Users,
    title: "Parent Engagement",
    description:
      "Schedule parent meetings, send automated invitations, and record meeting minutes — all within the workflow.",
  },
  {
    icon: BarChart3,
    title: "Analytics & Insights",
    description:
      "Real-time dashboards showing case trends, resolution times, behavior patterns, and counselor performance.",
  },
  {
    icon: FileText,
    title: "PDF Reports",
    description:
      "Generate audit-ready PDF case reports with full history, approvals, action plans, and school branding.",
  },
  {
    icon: Clock,
    title: "Automated Escalation",
    description:
      "Cases automatically escalate based on severity and time thresholds, keeping critical issues visible.",
  },
  {
    icon: Bell,
    title: "Smart Notifications",
    description:
      "Automated emails for case creation, approvals, meetings, and escalations — all activity logged.",
  },
];

const benefits = [
  "Multi-school support with data isolation",
  "End-to-end case workflow management",
  "Student ID auto-fill from database",
  "Counselor action tracking",
  "Configurable escalation rules",
  "Comprehensive audit trail",
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
              <GraduationCap className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-semibold text-foreground">BehaviorTrack</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild data-testid="button-login">
              <a href="/api/login">Sign In</a>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden py-20 lg:py-32">
          <div className="absolute inset-0 -z-10">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-accent/10" />
          </div>
          <div className="mx-auto max-w-7xl px-6">
            <div className="mx-auto max-w-3xl text-center">
              <Badge className="mb-6 no-default-active-elevate" variant="secondary">
                Enterprise-Grade School Management
              </Badge>
              <h1 className="mb-6 font-serif text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                Student Behavior
                <br />
                <span className="text-primary">Management System</span>
              </h1>
              <p className="mx-auto mb-8 max-w-2xl text-lg text-muted-foreground">
                A comprehensive platform for teachers, counselors, and administrators
                to track student behavior, manage intervention workflows, and generate
                actionable insights — all in one secure, multi-tenant system.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button size="lg" asChild data-testid="button-get-started">
                  <a href="/api/login">
                    Get Started <ArrowRight className="ml-2 h-4 w-4" />
                  </a>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <a href="#features">View Features</a>
                </Button>
              </div>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="h-4 w-4 text-chart-2" />
                  Free to get started
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="h-4 w-4 text-chart-2" />
                  No credit card required
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="h-4 w-4 text-chart-2" />
                  Multi-school ready
                </span>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="py-20 bg-card/30">
          <div className="mx-auto max-w-7xl px-6">
            <div className="mb-12 text-center">
              <h2 className="mb-3 font-serif text-3xl font-bold text-foreground">
                Everything You Need
              </h2>
              <p className="mx-auto max-w-xl text-muted-foreground">
                Built for real school environments with robust workflows,
                permissions, and audit capabilities.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <Card key={f.title} className="hover-elevate">
                  <CardContent className="p-6">
                    <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                      <f.icon className="h-5 w-5 text-primary" />
                    </div>
                    <h3 className="mb-2 font-semibold text-foreground">{f.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{f.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20">
          <div className="mx-auto max-w-7xl px-6">
            <div className="mx-auto grid max-w-5xl items-center gap-12 lg:grid-cols-2">
              <div>
                <h2 className="mb-4 font-serif text-3xl font-bold text-foreground">
                  Built for Enterprise Schools
                </h2>
                <p className="mb-6 text-muted-foreground leading-relaxed">
                  From case creation to resolution, every step is tracked,
                  approved, and documented. Our platform supports complex
                  organizational structures with multiple schools, each with
                  its own branding and data isolation.
                </p>
                <ul className="space-y-3">
                  {benefits.map((b) => (
                    <li key={b} className="flex items-center gap-2 text-sm text-foreground">
                      <CheckCircle className="h-4 w-4 text-chart-2 flex-shrink-0" />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
              <Card className="overflow-visible">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-medium text-foreground">Open Cases</span>
                      <span className="text-2xl font-bold text-primary">24</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div className="h-full w-3/4 rounded-full bg-primary" />
                    </div>
                    <div className="grid grid-cols-2 gap-4 pt-2">
                      <div className="text-center">
                        <div className="text-lg font-bold text-foreground">87%</div>
                        <div className="text-xs text-muted-foreground">Resolution Rate</div>
                      </div>
                      <div className="text-center">
                        <div className="text-lg font-bold text-foreground">2.4d</div>
                        <div className="text-xs text-muted-foreground">Avg. Resolution</div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="mx-auto max-w-7xl px-6 text-center text-sm text-muted-foreground">
          &copy; {new Date().getFullYear()} BehaviorTrack. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

function Badge({
  children,
  className = "",
  variant = "default",
}: {
  children: React.ReactNode;
  className?: string;
  variant?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-3 py-1 text-xs font-medium ${
        variant === "secondary"
          ? "bg-secondary text-secondary-foreground"
          : "bg-primary text-primary-foreground"
      } ${className}`}
    >
      {children}
    </span>
  );
}
