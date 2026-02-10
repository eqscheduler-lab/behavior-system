import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, Search, GraduationCap, Users, BookOpen } from "lucide-react";
import { useState, useMemo } from "react";
import type { Student } from "@shared/schema";

function StudentRow({ s }: { s: Student }) {
  return (
    <div className="flex items-center gap-4 px-6 py-3" data-testid={`row-student-${s.id}`}>
      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-chart-2/10 flex-shrink-0">
        <GraduationCap className="h-4 w-4 text-chart-2" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground">
          {s.firstName} {s.lastName}
        </p>
        <p className="text-xs text-muted-foreground">
          {s.studentId} · Grade {s.grade} · Section {s.classSection}
        </p>
      </div>
      <Badge
        className={`text-xs ${
          s.status === "active"
            ? "bg-chart-2/10 text-chart-2"
            : "bg-muted text-muted-foreground"
        }`}
      >
        {s.status}
      </Badge>
      <span className="text-xs text-muted-foreground hidden sm:block">
        {s.academicYear}
      </span>
    </div>
  );
}

function StudentList({ students }: { students: Student[] }) {
  if (students.length === 0) {
    return (
      <div className="p-12 text-center">
        <GraduationCap className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
        <p className="text-muted-foreground">No students found</p>
      </div>
    );
  }
  return (
    <div className="divide-y">
      {students.map((s) => (
        <StudentRow key={s.id} s={s} />
      ))}
    </div>
  );
}

export default function AdminStudentsPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const [selectedGrade, setSelectedGrade] = useState<string | null>(null);
  const [selectedClass, setSelectedClass] = useState<string | null>(null);
  const [form, setForm] = useState({
    studentId: "",
    firstName: "",
    lastName: "",
    grade: "",
    classSection: "",
    academicYear: "2025-2026",
    parentEmail: "",
    parentPhone: "",
  });

  const { data: students, isLoading } = useQuery<Student[]>({
    queryKey: ["/api/admin/students"],
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/admin/students", form);
    },
    onSuccess: () => {
      toast({ title: "Student added" });
      setShowAdd(false);
      setForm({
        studentId: "",
        firstName: "",
        lastName: "",
        grade: "",
        classSection: "",
        academicYear: "2025-2026",
        parentEmail: "",
        parentPhone: "",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/students"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const filtered = useMemo(() => {
    return (students || []).filter((s) => {
      if (!search) return true;
      const term = search.toLowerCase();
      return (
        s.firstName.toLowerCase().includes(term) ||
        s.lastName.toLowerCase().includes(term) ||
        s.studentId.toLowerCase().includes(term) ||
        s.grade.toLowerCase().includes(term) ||
        s.classSection.toLowerCase().includes(term)
      );
    });
  }, [students, search]);

  const grades = useMemo(() => {
    const gradeSet = new Set(filtered.map((s) => s.grade));
    return Array.from(gradeSet).sort((a, b) => {
      const numA = parseInt(a);
      const numB = parseInt(b);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.localeCompare(b);
    });
  }, [filtered]);

  const classes = useMemo(() => {
    const classSet = new Set(filtered.map((s) => `${s.grade}-${s.classSection}`));
    return Array.from(classSet).sort();
  }, [filtered]);

  const studentsForGrade = useMemo(() => {
    if (!selectedGrade) return [];
    return filtered.filter((s) => s.grade === selectedGrade);
  }, [filtered, selectedGrade]);

  const studentsForClass = useMemo(() => {
    if (!selectedClass) return [];
    const [grade, section] = selectedClass.split("-");
    return filtered.filter((s) => s.grade === grade && s.classSection === section);
  }, [filtered, selectedClass]);

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Student Management</h1>
          <p className="text-sm text-muted-foreground">Manage student records</p>
        </div>
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-student">
              <Plus className="mr-2 h-4 w-4" /> Add Student
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Student</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">Student ID</label>
                  <Input
                    value={form.studentId}
                    onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}
                    placeholder="STU-001"
                    className="mt-1"
                    data-testid="input-new-student-id"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Grade</label>
                  <Input
                    value={form.grade}
                    onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))}
                    placeholder="10"
                    className="mt-1"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">First Name</label>
                  <Input
                    value={form.firstName}
                    onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                    placeholder="John"
                    className="mt-1"
                    data-testid="input-student-first-name"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Last Name</label>
                  <Input
                    value={form.lastName}
                    onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                    placeholder="Doe"
                    className="mt-1"
                    data-testid="input-student-last-name"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">Class / Section</label>
                  <Input
                    value={form.classSection}
                    onChange={(e) => setForm((f) => ({ ...f, classSection: e.target.value }))}
                    placeholder="A"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Academic Year</label>
                  <Input
                    value={form.academicYear}
                    onChange={(e) => setForm((f) => ({ ...f, academicYear: e.target.value }))}
                    className="mt-1"
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">Parent Email</label>
                <Input
                  value={form.parentEmail}
                  onChange={(e) => setForm((f) => ({ ...f, parentEmail: e.target.value }))}
                  placeholder="parent@email.com"
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Parent Phone</label>
                <Input
                  value={form.parentPhone}
                  onChange={(e) => setForm((f) => ({ ...f, parentPhone: e.target.value }))}
                  placeholder="+1234567890"
                  className="mt-1"
                />
              </div>
              <Button
                onClick={() => addMutation.mutate()}
                disabled={addMutation.isPending || !form.studentId || !form.firstName || !form.lastName || !form.grade || !form.classSection}
                className="w-full"
                data-testid="button-save-student"
              >
                {addMutation.isPending ? "Adding..." : "Add Student"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search students..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
          data-testid="input-search-students"
        />
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="p-4 space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}
          </CardContent>
        </Card>
      ) : (
        <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); setSelectedGrade(null); setSelectedClass(null); }}>
          <TabsList data-testid="tabs-student-list">
            <TabsTrigger value="all" data-testid="tab-all-students">
              <Users className="mr-2 h-4 w-4" />
              All Students
            </TabsTrigger>
            <TabsTrigger value="grade" data-testid="tab-by-grade">
              <BookOpen className="mr-2 h-4 w-4" />
              By Grade
            </TabsTrigger>
            <TabsTrigger value="class" data-testid="tab-by-class">
              <GraduationCap className="mr-2 h-4 w-4" />
              By Class
            </TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="mt-4">
            <Card>
              <CardContent className="p-0">
                <StudentList students={filtered} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="grade" className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {grades.map((grade) => {
                const count = filtered.filter((s) => s.grade === grade).length;
                return (
                  <Button
                    key={grade}
                    variant={selectedGrade === grade ? "default" : "outline"}
                    onClick={() => setSelectedGrade(selectedGrade === grade ? null : grade)}
                    data-testid={`button-grade-${grade}`}
                    className="toggle-elevate"
                  >
                    Grade {grade}
                    <Badge variant="secondary" className="ml-2">{count}</Badge>
                  </Button>
                );
              })}
            </div>
            {selectedGrade ? (
              <Card>
                <CardContent className="p-0">
                  <div className="px-6 py-3 border-b">
                    <p className="text-sm font-medium text-foreground">Grade {selectedGrade} Students</p>
                    <p className="text-xs text-muted-foreground">{studentsForGrade.length} student{studentsForGrade.length !== 1 ? "s" : ""}</p>
                  </div>
                  <StudentList students={studentsForGrade} />
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <BookOpen className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
                  <p className="text-muted-foreground">Select a grade level to view students</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="class" className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {classes.map((cls) => {
                const [grade, section] = cls.split("-");
                const count = filtered.filter((s) => s.grade === grade && s.classSection === section).length;
                return (
                  <Button
                    key={cls}
                    variant={selectedClass === cls ? "default" : "outline"}
                    onClick={() => setSelectedClass(selectedClass === cls ? null : cls)}
                    data-testid={`button-class-${cls}`}
                    className="toggle-elevate"
                  >
                    {grade}-{section}
                    <Badge variant="secondary" className="ml-2">{count}</Badge>
                  </Button>
                );
              })}
            </div>
            {selectedClass ? (
              <Card>
                <CardContent className="p-0">
                  <div className="px-6 py-3 border-b">
                    <p className="text-sm font-medium text-foreground">Class {selectedClass} Students</p>
                    <p className="text-xs text-muted-foreground">{studentsForClass.length} student{studentsForClass.length !== 1 ? "s" : ""}</p>
                  </div>
                  <StudentList students={studentsForClass} />
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <GraduationCap className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
                  <p className="text-muted-foreground">Select a class to view students</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
