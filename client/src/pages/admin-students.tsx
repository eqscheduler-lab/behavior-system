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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Search, GraduationCap, Users, BookOpen, MoreVertical, Pencil, Trash2, Upload, FileSpreadsheet, CheckCircle, XCircle, Download } from "lucide-react";
import { useState, useMemo, useRef } from "react";
import type { Student, StaffProfile } from "@shared/schema";

const emptyForm = {
  studentId: "", fullName: "", grade: "", classSection: "",
  academicYear: "2025-2026", parentEmail: "", parentPhone: "", schoolId: "",
};

function StudentRow({ s, onEdit, onDelete }: { s: Student; onEdit: (s: Student) => void; onDelete: (s: Student) => void }) {
  return (
    <div className="flex items-center gap-4 px-6 py-3" data-testid={`row-student-${s.id}`}>
      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-chart-2/10 flex-shrink-0">
        <GraduationCap className="h-4 w-4 text-chart-2" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground">{s.fullName}</p>
        <p className="text-xs text-muted-foreground">{s.studentId}{(s as any).schoolName ? ` · ${(s as any).schoolName}` : ""} · Grade {s.grade} · Section {s.classSection}</p>
      </div>
      <Badge className={`text-xs ${s.status === "active" ? "bg-chart-2/10 text-chart-2" : "bg-muted text-muted-foreground"}`}>
        {s.status}
      </Badge>
      <span className="text-xs text-muted-foreground hidden sm:block">{s.academicYear}</span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" data-testid={`button-student-actions-${s.id}`}>
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onEdit(s)} data-testid={`button-edit-student-${s.id}`}>
            <Pencil className="mr-2 h-4 w-4" /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onDelete(s)} className="text-destructive" data-testid={`button-delete-student-${s.id}`}>
            <Trash2 className="mr-2 h-4 w-4" /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function StudentList({ students, onEdit, onDelete }: { students: Student[]; onEdit: (s: Student) => void; onDelete: (s: Student) => void }) {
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
      {students.map((s) => <StudentRow key={s.id} s={s} onEdit={onEdit} onDelete={onDelete} />)}
    </div>
  );
}

export default function AdminStudentsPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [deleteStudent, setDeleteStudent] = useState<Student | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  const [selectedGrade, setSelectedGrade] = useState<string | null>(null);
  const [selectedClass, setSelectedClass] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const { data: profile } = useQuery<StaffProfile>({
    queryKey: ["/api/staff/me"],
  });

  const { data: schools } = useQuery<{ id: number; name: string; location: string | null }[]>({
    queryKey: ["/api/admin/schools"],
    enabled: profile?.role === "super_admin" && !profile?.schoolId,
  });

  const { data: students, isLoading } = useQuery<Student[]>({
    queryKey: ["/api/admin/students"],
  });

  const { data: schoolSettings } = useQuery<{ grades: string[]; classSections: string[] }>({
    queryKey: ["/api/school/settings"],
  });

  const gradeOptions = schoolSettings?.grades || [];
  const sectionOptions = schoolSettings?.classSections || [];

  const addMutation = useMutation({
    mutationFn: async () => { await apiRequest("POST", "/api/admin/students", { ...form, schoolId: form.schoolId }); },
    onSuccess: () => {
      toast({ title: "Student added" });
      setShowAdd(false);
      setForm(emptyForm);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/students"] });
    },
    onError: (error: Error) => { toast({ title: "Error", description: error.message, variant: "destructive" }); },
  });

  const editMutation = useMutation({
    mutationFn: async () => {
      if (!editStudent) return;
      await apiRequest("PATCH", `/api/admin/students/${editStudent.id}`, {
        fullName: form.fullName, grade: form.grade,
        classSection: form.classSection, academicYear: form.academicYear,
        parentEmail: form.parentEmail, parentPhone: form.parentPhone,
      });
    },
    onSuccess: () => {
      toast({ title: "Student updated" });
      setEditStudent(null);
      setForm(emptyForm);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/students"] });
    },
    onError: (error: Error) => { toast({ title: "Error", description: error.message, variant: "destructive" }); },
  });

  const deleteMutation = useMutation({
    mutationFn: async (studentId: number) => {
      await apiRequest("DELETE", `/api/admin/students/${studentId}`);
    },
    onSuccess: () => {
      toast({ title: "Student deleted" });
      setDeleteStudent(null);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/students"] });
    },
    onError: (error: Error) => { toast({ title: "Error", description: error.message, variant: "destructive" }); },
  });

  const [showImport, setShowImport] = useState(false);
  const [importResults, setImportResults] = useState<{ total: number; imported: number; errors: any[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const importMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const importUrl = form.schoolId ? `/api/admin/students/bulk-import?schoolId=${form.schoolId}` : "/api/admin/students/bulk-import";
      const res = await fetch(importUrl, {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Import failed");
      }
      return res.json();
    },
    onSuccess: (data) => {
      setImportResults(data);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/students"] });
      toast({ title: `Imported ${data.imported} of ${data.total} students` });
    },
    onError: (error: Error) => { toast({ title: "Import failed", description: error.message, variant: "destructive" }); },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImportResults(null);
      importMutation.mutate(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const downloadTemplate = () => {
    const csv = "student_id,full_name,grade,class_section,academic_year,parent_email,parent_phone\nSTU-101,John Smith,10,A,2025-2026,parent@email.com,+1-555-0100";
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const openEdit = (s: Student) => {
    setForm({
      studentId: s.studentId, fullName: s.fullName, grade: s.grade,
      classSection: s.classSection, academicYear: s.academicYear,
      parentEmail: s.parentEmail || "", parentPhone: s.parentPhone || "",
      schoolId: String(s.schoolId),
    });
    setEditStudent(s);
  };

  const filtered = useMemo(() => {
    return (students || []).filter((s) => {
      if (!search) return true;
      const term = search.toLowerCase();
      return s.fullName.toLowerCase().includes(term) ||
        s.studentId.toLowerCase().includes(term) || s.grade.toLowerCase().includes(term) || s.classSection.toLowerCase().includes(term);
    });
  }, [students, search]);

  const grades = useMemo(() => {
    const gradeSet = new Set(filtered.map((s) => s.grade));
    return Array.from(gradeSet).sort((a, b) => { const nA = parseInt(a), nB = parseInt(b); if (!isNaN(nA) && !isNaN(nB)) return nA - nB; return a.localeCompare(b); });
  }, [filtered]);

  const classes = useMemo(() => Array.from(new Set(filtered.map((s) => `${s.grade}-${s.classSection}`))).sort(), [filtered]);
  const studentsForGrade = useMemo(() => selectedGrade ? filtered.filter((s) => s.grade === selectedGrade) : [], [filtered, selectedGrade]);
  const studentsForClass = useMemo(() => {
    if (!selectedClass) return [];
    const [grade, section] = selectedClass.split("-");
    return filtered.filter((s) => s.grade === grade && s.classSection === section);
  }, [filtered, selectedClass]);

  const renderStudentForm = (isEdit: boolean) => (
    <div className="space-y-3 pt-2">
      {!isEdit && profile?.role === "super_admin" && !profile?.schoolId && schools && schools.length > 0 && (
        <div>
          <label className="text-sm font-medium">School</label>
          <Select value={form.schoolId} onValueChange={(v) => setForm((f) => ({ ...f, schoolId: v }))}>
            <SelectTrigger className="mt-1" data-testid="select-student-school">
              <SelectValue placeholder="Select school" />
            </SelectTrigger>
            <SelectContent>
              {schools.map((sch: any) => (
                <SelectItem key={sch.id} value={String(sch.id)} data-testid={`option-school-${sch.id}`}>{sch.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-sm font-medium">Student ID</label>
          <Input value={form.studentId} onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))} placeholder="STU-001" className="mt-1" disabled={isEdit} data-testid="input-new-student-id" />
        </div>
        <div>
          <label className="text-sm font-medium">Grade</label>
          {gradeOptions.length > 0 ? (
            <Select value={form.grade} onValueChange={(v) => setForm((f) => ({ ...f, grade: v }))}>
              <SelectTrigger className="mt-1" data-testid="select-student-grade">
                <SelectValue placeholder="Select grade" />
              </SelectTrigger>
              <SelectContent>
                {gradeOptions.map((g) => (
                  <SelectItem key={g} value={g} data-testid={`option-grade-${g}`}>Grade {g}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input value={form.grade} onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))} placeholder="10" className="mt-1" />
          )}
        </div>
      </div>
      <div>
        <label className="text-sm font-medium">Full Name</label>
        <Input value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} placeholder="John Doe" className="mt-1" data-testid="input-student-full-name" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-sm font-medium">Class / Section</label>
          {sectionOptions.length > 0 ? (
            <Select value={form.classSection} onValueChange={(v) => setForm((f) => ({ ...f, classSection: v }))}>
              <SelectTrigger className="mt-1" data-testid="select-student-section">
                <SelectValue placeholder="Select section" />
              </SelectTrigger>
              <SelectContent>
                {sectionOptions.map((s) => (
                  <SelectItem key={s} value={s} data-testid={`option-section-${s}`}>Section {s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input value={form.classSection} onChange={(e) => setForm((f) => ({ ...f, classSection: e.target.value }))} placeholder="A" className="mt-1" />
          )}
        </div>
        <div>
          <label className="text-sm font-medium">Academic Year</label>
          <Input value={form.academicYear} onChange={(e) => setForm((f) => ({ ...f, academicYear: e.target.value }))} className="mt-1" />
        </div>
      </div>
      <div>
        <label className="text-sm font-medium">Parent Email</label>
        <Input value={form.parentEmail} onChange={(e) => setForm((f) => ({ ...f, parentEmail: e.target.value }))} placeholder="parent@email.com" className="mt-1" />
      </div>
      <div>
        <label className="text-sm font-medium">Parent Phone</label>
        <Input value={form.parentPhone} onChange={(e) => setForm((f) => ({ ...f, parentPhone: e.target.value }))} placeholder="+1234567890" className="mt-1" />
      </div>
      <Button
        onClick={() => isEdit ? editMutation.mutate() : addMutation.mutate()}
        disabled={(isEdit ? editMutation.isPending : addMutation.isPending) || !form.fullName || !form.grade || !form.classSection || (!isEdit && !form.studentId) || (profile?.role === "super_admin" && !profile?.schoolId && !form.schoolId)}
        className="w-full" data-testid="button-save-student"
      >
        {(isEdit ? editMutation.isPending : addMutation.isPending) ? "Saving..." : isEdit ? "Save Changes" : "Add Student"}
      </Button>
    </div>
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Student Management</h1>
          <p className="text-sm text-muted-foreground">Manage student records</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Dialog open={showImport} onOpenChange={(o) => { setShowImport(o); if (!o) setImportResults(null); }}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="button-import-students"><Upload className="mr-2 h-4 w-4" /> Import CSV</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Bulk Import Students</DialogTitle></DialogHeader>
              <div className="space-y-4 pt-2">
                <div className="rounded-md border border-dashed p-6 text-center space-y-3">
                  <FileSpreadsheet className="mx-auto h-8 w-8 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Upload a CSV file with student records</p>
                  <p className="text-xs text-muted-foreground">Required columns: student_id, full_name, grade, class_section</p>
                  <p className="text-xs text-muted-foreground">Optional: academic_year, parent_email, parent_phone</p>
                  {profile?.role === "super_admin" && !profile?.schoolId && schools && schools.length > 0 && (
                  <div className="mb-3">
                    <label className="text-sm font-medium">School</label>
                    <Select value={form.schoolId} onValueChange={(v) => setForm((f) => ({ ...f, schoolId: v }))}>
                      <SelectTrigger className="mt-1" data-testid="select-import-school">
                        <SelectValue placeholder="Select school" />
                      </SelectTrigger>
                      <SelectContent>
                        {schools.map((sch: any) => (
                          <SelectItem key={sch.id} value={String(sch.id)} data-testid={`option-import-school-${sch.id}`}>{sch.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="flex items-center justify-center gap-2 flex-wrap">
                    <input type="file" accept=".csv" ref={fileInputRef} onChange={handleFileSelect} className="hidden" data-testid="input-import-file" />
                    <Button onClick={() => fileInputRef.current?.click()} disabled={importMutation.isPending} data-testid="button-select-csv">
                      {importMutation.isPending ? "Importing..." : "Select CSV File"}
                    </Button>
                    <Button variant="outline" size="sm" onClick={downloadTemplate} data-testid="button-download-template">
                      <Download className="mr-2 h-4 w-4" /> Template
                    </Button>
                  </div>
                </div>
                {importResults && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-chart-2" />
                      <span className="text-sm">{importResults.imported} of {importResults.total} imported successfully</span>
                    </div>
                    {importResults.errors.length > 0 && (
                      <div className="rounded-md bg-destructive/10 p-3 space-y-1 max-h-40 overflow-y-auto">
                        {importResults.errors.map((e: any, i: number) => (
                          <div key={i} className="flex items-start gap-2 text-xs">
                            <XCircle className="h-3 w-3 text-destructive mt-0.5 flex-shrink-0" />
                            <span className="text-destructive">Row {e.row}: {e.error}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
          <Dialog open={showAdd} onOpenChange={(o) => { setShowAdd(o); if (!o) setForm(emptyForm); }}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-student"><Plus className="mr-2 h-4 w-4" /> Add Student</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Student</DialogTitle></DialogHeader>
              {renderStudentForm(false)}
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search students..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" data-testid="input-search-students" />
      </div>

      {isLoading ? (
        <Card><CardContent className="p-4 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</CardContent></Card>
      ) : (
        <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); setSelectedGrade(null); setSelectedClass(null); }}>
          <TabsList data-testid="tabs-student-list">
            <TabsTrigger value="all" data-testid="tab-all-students"><Users className="mr-2 h-4 w-4" />All Students</TabsTrigger>
            <TabsTrigger value="grade" data-testid="tab-by-grade"><BookOpen className="mr-2 h-4 w-4" />By Grade</TabsTrigger>
            <TabsTrigger value="class" data-testid="tab-by-class"><GraduationCap className="mr-2 h-4 w-4" />By Class</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="mt-4">
            <Card><CardContent className="p-0"><StudentList students={filtered} onEdit={openEdit} onDelete={setDeleteStudent} /></CardContent></Card>
          </TabsContent>

          <TabsContent value="grade" className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {grades.map((grade) => (
                <Button key={grade} variant={selectedGrade === grade ? "default" : "outline"} onClick={() => setSelectedGrade(selectedGrade === grade ? null : grade)} data-testid={`button-grade-${grade}`} className="toggle-elevate">
                  Grade {grade}<Badge variant="secondary" className="ml-2">{filtered.filter((s) => s.grade === grade).length}</Badge>
                </Button>
              ))}
            </div>
            {selectedGrade ? (
              <Card><CardContent className="p-0">
                <div className="px-6 py-3 border-b">
                  <p className="text-sm font-medium text-foreground">Grade {selectedGrade} Students</p>
                  <p className="text-xs text-muted-foreground">{studentsForGrade.length} student{studentsForGrade.length !== 1 ? "s" : ""}</p>
                </div>
                <StudentList students={studentsForGrade} onEdit={openEdit} onDelete={setDeleteStudent} />
              </CardContent></Card>
            ) : (
              <Card><CardContent className="p-12 text-center"><BookOpen className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" /><p className="text-muted-foreground">Select a grade level to view students</p></CardContent></Card>
            )}
          </TabsContent>

          <TabsContent value="class" className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {classes.map((cls) => {
                const [grade, section] = cls.split("-");
                return (
                  <Button key={cls} variant={selectedClass === cls ? "default" : "outline"} onClick={() => setSelectedClass(selectedClass === cls ? null : cls)} data-testid={`button-class-${cls}`} className="toggle-elevate">
                    {grade}-{section}<Badge variant="secondary" className="ml-2">{filtered.filter((s) => s.grade === grade && s.classSection === section).length}</Badge>
                  </Button>
                );
              })}
            </div>
            {selectedClass ? (
              <Card><CardContent className="p-0">
                <div className="px-6 py-3 border-b">
                  <p className="text-sm font-medium text-foreground">Class {selectedClass} Students</p>
                  <p className="text-xs text-muted-foreground">{studentsForClass.length} student{studentsForClass.length !== 1 ? "s" : ""}</p>
                </div>
                <StudentList students={studentsForClass} onEdit={openEdit} onDelete={setDeleteStudent} />
              </CardContent></Card>
            ) : (
              <Card><CardContent className="p-12 text-center"><GraduationCap className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" /><p className="text-muted-foreground">Select a class to view students</p></CardContent></Card>
            )}
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={!!editStudent} onOpenChange={(o) => { if (!o) { setEditStudent(null); setForm(emptyForm); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Student</DialogTitle></DialogHeader>
          {renderStudentForm(true)}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteStudent} onOpenChange={(o) => { if (!o) setDeleteStudent(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Student</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {deleteStudent?.fullName} ({deleteStudent?.studentId})? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteStudent) deleteMutation.mutate(deleteStudent.id); }} data-testid="button-confirm-delete-student">
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
