import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, Search, Users, MoreVertical, Pencil, Trash2, KeyRound, Upload, FileSpreadsheet, CheckCircle, XCircle, Download } from "lucide-react";
import { useState, useRef } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { StaffProfile } from "@shared/schema";

interface StaffWithUser {
  id: number;
  staffId: string;
  role: string;
  department: string | null;
  isActive: boolean;
  userId: string;
  username: string;
  email: string | null;
  fullName: string | null;
  schoolName?: string;
}

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  principal: "Principal",
  vp_academic: "VP Academic",
  vp_operations: "VP Operations",
  school_coordinator: "School Coordinator",
  teacher: "Teacher",
  counselor: "Counselor",
};

const roleColors: Record<string, string> = {
  super_admin: "bg-chart-5/10 text-chart-5",
  principal: "bg-chart-4/10 text-chart-4",
  vp_academic: "bg-chart-1/10 text-chart-1",
  vp_operations: "bg-chart-3/10 text-chart-3",
  school_coordinator: "bg-chart-3/10 text-chart-3",
  teacher: "bg-chart-2/10 text-chart-2",
  counselor: "bg-primary/10 text-primary",
};

const emptyForm = { username: "", email: "", fullName: "", role: "teacher", staffId: "", department: "", schoolId: "" };

export default function AdminStaffPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editStaff, setEditStaff] = useState<StaffWithUser | null>(null);
  const [deleteStaff, setDeleteStaff] = useState<StaffWithUser | null>(null);
  const [resetStaff, setResetStaff] = useState<StaffWithUser | null>(null);
  const [form, setForm] = useState(emptyForm);

  const { data: staff, isLoading } = useQuery<StaffWithUser[]>({
    queryKey: ["/api/admin/staff"],
  });

  const { data: profile } = useQuery<StaffProfile>({
    queryKey: ["/api/staff/me"],
  });

  const { data: schools } = useQuery<{ id: number; name: string; location: string | null }[]>({
    queryKey: ["/api/admin/schools"],
    enabled: profile?.role === "super_admin" && !profile?.schoolId,
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/admin/staff", form);
    },
    onSuccess: () => {
      toast({ title: "Staff member added" });
      setShowAdd(false);
      setForm(emptyForm);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/staff"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const editMutation = useMutation({
    mutationFn: async () => {
      if (!editStaff) return;
      await apiRequest("PATCH", `/api/admin/staff/${editStaff.id}`, {
        username: form.username,
        email: form.email,
        fullName: form.fullName,
        role: form.role,
        department: form.department,
        staffId: form.staffId,
      });
    },
    onSuccess: () => {
      toast({ title: "Staff updated" });
      setEditStaff(null);
      setForm(emptyForm);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/staff"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (staffId: number) => {
      await apiRequest("DELETE", `/api/admin/staff/${staffId}`);
    },
    onSuccess: () => {
      toast({ title: "Staff member deleted" });
      setDeleteStaff(null);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/staff"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      if (!resetStaff) return;
      await apiRequest("POST", `/api/admin/staff/${resetStaff.id}/reset-password`);
    },
    onSuccess: () => {
      toast({ title: "Password reset to Staff123" });
      setResetStaff(null);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const [showImport, setShowImport] = useState(false);
  const [importResults, setImportResults] = useState<{ total: number; imported: number; errors: any[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const importMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const importUrl = form.schoolId ? `/api/admin/staff/bulk-import?schoolId=${form.schoolId}` : "/api/admin/staff/bulk-import";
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
      queryClient.invalidateQueries({ queryKey: ["/api/admin/staff"] });
      toast({ title: `Imported ${data.imported} of ${data.total} staff members` });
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
    const csv = "staff_id,username,full_name,role,email,department,password\nSTF-101,jsmith,John Smith,teacher,jsmith@school.com,Science,Staff123";
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "staff_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const openEdit = (s: StaffWithUser) => {
    setForm({
      username: s.username,
      email: s.email || "",
      fullName: s.fullName || "",
      role: s.role,
      staffId: s.staffId,
      department: s.department || "",
      schoolId: "",
    });
    setEditStaff(s);
  };

  const filtered = (staff || []).filter((s) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      (s.fullName?.toLowerCase() || "").includes(term) ||
      (s.email?.toLowerCase() || "").includes(term) ||
      s.staffId.toLowerCase().includes(term) ||
      s.username.toLowerCase().includes(term)
    );
  });

  const renderStaffForm = (isEdit: boolean) => (
    <div className="space-y-4 pt-2">
      {!isEdit && profile?.role === "super_admin" && !profile?.schoolId && schools && schools.length > 0 && (
        <div>
          <label className="text-sm font-medium">School</label>
          <Select value={form.schoolId} onValueChange={(v) => setForm((f) => ({ ...f, schoolId: v }))}>
            <SelectTrigger className="mt-1" data-testid="select-staff-school">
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
      <div>
        <label className="text-sm font-medium">Username</label>
        <Input value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} placeholder="jsmith" className="mt-1" data-testid="input-staff-username" />
      </div>
      <div>
        <label className="text-sm font-medium">Full Name</label>
        <Input value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} placeholder="John Smith" className="mt-1" data-testid="input-staff-full-name" />
      </div>
      <div>
        <label className="text-sm font-medium">Email</label>
        <Input value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="staff@school.com" className="mt-1" data-testid="input-staff-email" />
      </div>
      <div>
        <label className="text-sm font-medium">Staff ID</label>
        <Input value={form.staffId} onChange={(e) => setForm((f) => ({ ...f, staffId: e.target.value }))} placeholder="STF-001" className="mt-1" data-testid="input-staff-id" />
      </div>
      <div>
        <label className="text-sm font-medium">Role</label>
        <Select value={form.role} onValueChange={(v) => setForm((f) => ({ ...f, role: v }))}>
          <SelectTrigger className="mt-1" data-testid="select-staff-role"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="teacher">Teacher</SelectItem>
            <SelectItem value="counselor">Counselor</SelectItem>
            <SelectItem value="school_coordinator">School Coordinator</SelectItem>
            <SelectItem value="vp_academic">VP Academic</SelectItem>
            <SelectItem value="vp_operations">VP Operations</SelectItem>
            <SelectItem value="principal">Principal</SelectItem>
            <SelectItem value="super_admin">Super Admin</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <label className="text-sm font-medium">Department</label>
        <Input value={form.department} onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))} placeholder="Science" className="mt-1" />
      </div>
      <Button
        onClick={() => isEdit ? editMutation.mutate() : addMutation.mutate()}
        disabled={(isEdit ? editMutation.isPending : addMutation.isPending) || (!isEdit && (!form.username || !form.email || !form.staffId)) || (!isEdit && profile?.role === "super_admin" && !profile?.schoolId && !form.schoolId)}
        className="w-full"
        data-testid="button-save-staff"
      >
        {(isEdit ? editMutation.isPending : addMutation.isPending) ? "Saving..." : isEdit ? "Save Changes" : "Add Staff Member"}
      </Button>
    </div>
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Staff Management</h1>
          <p className="text-sm text-muted-foreground">Manage staff accounts and roles</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Dialog open={showImport} onOpenChange={(o) => { setShowImport(o); if (!o) setImportResults(null); }}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="button-import-staff"><Upload className="mr-2 h-4 w-4" /> Import CSV</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Bulk Import Staff</DialogTitle></DialogHeader>
              <div className="space-y-4 pt-2">
                <div className="rounded-md border border-dashed p-6 text-center space-y-3">
                  <FileSpreadsheet className="mx-auto h-8 w-8 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Upload a CSV file with staff records</p>
                  <p className="text-xs text-muted-foreground">Required: staff_id, username, full_name, role</p>
                  <p className="text-xs text-muted-foreground">Optional: email, department, password (default: Staff123)</p>
                  <p className="text-xs text-muted-foreground">Valid roles: teacher, counselor, principal, vp_academic, vp_operations, school_coordinator</p>
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <input type="file" accept=".csv" ref={fileInputRef} onChange={handleFileSelect} className="hidden" data-testid="input-import-staff-file" />
                    <Button onClick={() => fileInputRef.current?.click()} disabled={importMutation.isPending} data-testid="button-select-staff-csv">
                      {importMutation.isPending ? "Importing..." : "Select CSV File"}
                    </Button>
                    <Button variant="outline" size="sm" onClick={downloadTemplate} data-testid="button-download-staff-template">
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
              <Button data-testid="button-add-staff"><Plus className="mr-2 h-4 w-4" /> Add Staff</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Staff Member</DialogTitle></DialogHeader>
              {renderStaffForm(false)}
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search staff..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" data-testid="input-search-staff" />
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center">
              <Users className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
              <p className="text-muted-foreground">No staff members found</p>
            </div>
          ) : (
            <div className="divide-y">
              {filtered.map((s) => (
                <div key={s.id} className="flex items-center gap-4 px-6 py-4" data-testid={`row-staff-${s.id}`}>
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="text-xs">
                      {(s.fullName || "?")[0].toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {s.fullName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium" data-testid={`text-staff-username-${s.id}`}>@{s.username}</span> · {s.email} · {s.staffId}
                    </p>
                  </div>
                  <Badge className={`text-xs ${roleColors[s.role] || ""}`}>
                    {roleLabels[s.role] || s.role}
                  </Badge>
                  {s.department && (
                    <span className="text-xs text-muted-foreground hidden sm:block">
                      {s.department}
                    </span>
                  )}
                  {s.schoolName && (
                    <span className="text-xs text-muted-foreground hidden sm:block">
                      {s.schoolName}
                    </span>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon" variant="ghost" data-testid={`button-staff-actions-${s.id}`}>
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEdit(s)} data-testid={`button-edit-staff-${s.id}`}>
                        <Pencil className="mr-2 h-4 w-4" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setResetStaff(s)} data-testid={`button-reset-password-${s.id}`}>
                        <KeyRound className="mr-2 h-4 w-4" /> Reset Password
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setDeleteStaff(s)} className="text-destructive" data-testid={`button-delete-staff-${s.id}`}>
                        <Trash2 className="mr-2 h-4 w-4" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editStaff} onOpenChange={(o) => { if (!o) { setEditStaff(null); setForm(emptyForm); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Staff Member</DialogTitle></DialogHeader>
          {renderStaffForm(true)}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteStaff} onOpenChange={(o) => { if (!o) setDeleteStaff(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Staff Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {deleteStaff?.fullName} (@{deleteStaff?.username})? This will remove their account and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteStaff) deleteMutation.mutate(deleteStaff.id); }} data-testid="button-confirm-delete">
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!resetStaff} onOpenChange={(o) => { if (!o) setResetStaff(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Password</AlertDialogTitle>
            <AlertDialogDescription>
              Reset the password for {resetStaff?.fullName} (@{resetStaff?.username}) to the default password "Staff123"?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => resetMutation.mutate()} data-testid="button-confirm-reset">
              {resetMutation.isPending ? "Resetting..." : "Reset Password"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
