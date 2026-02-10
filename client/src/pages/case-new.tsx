import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Search, CheckCircle, AlertCircle } from "lucide-react";
import { Link } from "wouter";
import type { Student } from "@shared/schema";
import { isUnauthorizedError } from "@/lib/auth-utils";

const caseFormSchema = z.object({
  studentId: z.string().min(1, "Student ID is required"),
  caseType: z.enum(["behavioral", "academic", "attendance", "bullying", "disciplinary", "other"]),
  severity: z.enum(["low", "medium", "high", "critical"]),
  title: z.string().min(3, "Title must be at least 3 characters"),
  description: z.string().min(10, "Description must be at least 10 characters"),
});

type CaseFormValues = z.infer<typeof caseFormSchema>;

export default function CaseNew() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [studentIdSearch, setStudentIdSearch] = useState("");
  const [foundStudent, setFoundStudent] = useState<Student | null>(null);
  const [studentError, setStudentError] = useState("");
  const [searchingStudent, setSearchingStudent] = useState(false);

  const form = useForm<CaseFormValues>({
    resolver: zodResolver(caseFormSchema),
    defaultValues: {
      studentId: "",
      caseType: "behavioral",
      severity: "medium",
      title: "",
      description: "",
    },
  });

  const lookupStudent = async () => {
    if (!studentIdSearch.trim()) return;
    setSearchingStudent(true);
    setStudentError("");
    setFoundStudent(null);
    try {
      const res = await fetch(`/api/students/lookup/${encodeURIComponent(studentIdSearch.trim())}`, {
        credentials: "include",
      });
      if (!res.ok) {
        if (res.status === 404) {
          setStudentError("Student not found. Please check the Student ID.");
        } else {
          setStudentError("Error looking up student");
        }
        return;
      }
      const student = await res.json();
      setFoundStudent(student);
      form.setValue("studentId", student.studentId);
    } catch {
      setStudentError("Error looking up student");
    } finally {
      setSearchingStudent(false);
    }
  };

  const createMutation = useMutation({
    mutationFn: async (values: CaseFormValues) => {
      const res = await apiRequest("POST", "/api/cases", values);
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Case created", description: `Ticket ${data.ticketId} created successfully` });
      queryClient.invalidateQueries({ queryKey: ["/api/cases"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cases/stats"] });
      navigate(`/cases/${data.id}`);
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

  const onSubmit = (values: CaseFormValues) => {
    if (!foundStudent) {
      setStudentError("Please look up a valid Student ID first");
      return;
    }
    createMutation.mutate(values);
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/cases">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">New Case</h1>
          <p className="text-sm text-muted-foreground">
            Report a student behavior concern
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Student Lookup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Enter Student ID (e.g., STU-001)"
                value={studentIdSearch}
                onChange={(e) => setStudentIdSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && lookupStudent()}
                className="pl-9"
                data-testid="input-student-id"
              />
            </div>
            <Button
              onClick={lookupStudent}
              disabled={searchingStudent || !studentIdSearch.trim()}
              data-testid="button-lookup-student"
            >
              {searchingStudent ? "Searching..." : "Look Up"}
            </Button>
          </div>

          {studentError && (
            <div className="flex items-center gap-2 text-sm text-destructive" data-testid="text-student-error">
              <AlertCircle className="h-4 w-4" />
              {studentError}
            </div>
          )}

          {foundStudent && (
            <div className="rounded-md border bg-card/50 p-4 space-y-3" data-testid="student-info-card">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="h-4 w-4 text-chart-2" />
                <span className="text-sm font-medium text-foreground">Student Found</span>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Name: </span>
                  <span className="font-medium text-foreground" data-testid="text-student-name">
                    {foundStudent.firstName} {foundStudent.lastName}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Student ID: </span>
                  <span className="font-medium text-foreground" data-testid="text-student-id">{foundStudent.studentId}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Grade: </span>
                  <span className="font-medium text-foreground" data-testid="text-student-grade">
                    {foundStudent.grade}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Class / Section: </span>
                  <span className="font-medium text-foreground" data-testid="text-student-class">{foundStudent.classSection}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Academic Year: </span>
                  <span className="font-medium text-foreground" data-testid="text-student-year">{foundStudent.academicYear}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Status: </span>
                  <span className="font-medium text-foreground" data-testid="text-student-status">{foundStudent.status}</span>
                </div>
              </div>
              {(foundStudent.parentEmail || foundStudent.parentPhone) && (
                <div className="border-t pt-2 mt-2">
                  <p className="text-xs font-medium text-muted-foreground mb-1">Parent / Guardian Contact</p>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                    {foundStudent.parentEmail && (
                      <div>
                        <span className="text-muted-foreground">Email: </span>
                        <span className="font-medium text-foreground" data-testid="text-parent-email">{foundStudent.parentEmail}</span>
                      </div>
                    )}
                    {foundStudent.parentPhone && (
                      <div>
                        <span className="text-muted-foreground">Phone: </span>
                        <span className="font-medium text-foreground" data-testid="text-parent-phone">{foundStudent.parentPhone}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Case Details</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="caseType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Case Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-case-type">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="behavioral">Behavioral</SelectItem>
                          <SelectItem value="academic">Academic</SelectItem>
                          <SelectItem value="attendance">Attendance</SelectItem>
                          <SelectItem value="bullying">Bullying</SelectItem>
                          <SelectItem value="disciplinary">Disciplinary</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="severity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Severity</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-severity">
                            <SelectValue placeholder="Select severity" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="critical">Critical</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Brief summary of the concern" {...field} data-testid="input-case-title" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Provide detailed description of the behavior concern..."
                        className="min-h-[120px] resize-none"
                        {...field}
                        data-testid="textarea-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex gap-3 pt-2">
                <Button
                  type="submit"
                  disabled={createMutation.isPending || !foundStudent}
                  data-testid="button-submit-case"
                >
                  {createMutation.isPending ? "Creating..." : "Submit Case"}
                </Button>
                <Button type="button" variant="outline" asChild>
                  <Link href="/cases">Cancel</Link>
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
