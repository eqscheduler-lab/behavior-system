import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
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
import { Plus, School, MapPin, MoreVertical, Pencil, Trash2, Settings, X, GraduationCap, BookOpen, ImagePlus, Upload, Loader2 } from "lucide-react";
import { useState, useRef } from "react";
import type { School as SchoolType } from "@shared/schema";

export default function AdminSchoolsPage() {
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [editSchool, setEditSchool] = useState<SchoolType | null>(null);
  const [deleteSchool, setDeleteSchool] = useState<SchoolType | null>(null);
  const [settingsSchool, setSettingsSchool] = useState<SchoolType | null>(null);
  const [logoSchool, setLogoSchool] = useState<SchoolType | null>(null);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [settingsGrades, setSettingsGrades] = useState<string[]>([]);
  const [settingsSections, setSettingsSections] = useState<string[]>([]);
  const [newGrade, setNewGrade] = useState("");
  const [newSection, setNewSection] = useState("");

  const { data: schools, isLoading } = useQuery<SchoolType[]>({
    queryKey: ["/api/admin/schools"],
  });

  const addMutation = useMutation({
    mutationFn: async () => { await apiRequest("POST", "/api/admin/schools", { name, location }); },
    onSuccess: () => {
      toast({ title: "School added" });
      setShowAdd(false);
      setName(""); setLocation("");
      queryClient.invalidateQueries({ queryKey: ["/api/admin/schools"] });
    },
    onError: (error: Error) => { toast({ title: "Error", description: error.message, variant: "destructive" }); },
  });

  const editMutation = useMutation({
    mutationFn: async () => {
      if (!editSchool) return;
      await apiRequest("PATCH", `/api/admin/schools/${editSchool.id}`, { name, location });
    },
    onSuccess: () => {
      toast({ title: "School updated" });
      setEditSchool(null);
      setName(""); setLocation("");
      queryClient.invalidateQueries({ queryKey: ["/api/admin/schools"] });
    },
    onError: (error: Error) => { toast({ title: "Error", description: error.message, variant: "destructive" }); },
  });

  const deleteMutation = useMutation({
    mutationFn: async (schoolId: number) => {
      await apiRequest("DELETE", `/api/admin/schools/${schoolId}`);
    },
    onSuccess: () => {
      toast({ title: "School and all associated data deleted" });
      setDeleteSchool(null);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/schools"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/students"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/staff"] });
    },
    onError: (error: Error) => { toast({ title: "Error", description: error.message, variant: "destructive" }); },
  });

  const saveSettingsMutation = useMutation({
    mutationFn: async () => {
      if (!settingsSchool) return;
      await apiRequest("PUT", `/api/admin/schools/${settingsSchool.id}/settings`, {
        grades: settingsGrades,
        classSections: settingsSections,
      });
    },
    onSuccess: () => {
      toast({ title: "School settings saved" });
      setSettingsSchool(null);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/schools"] });
      queryClient.invalidateQueries({ queryKey: ["/api/school/settings"] });
    },
    onError: (error: Error) => { toast({ title: "Error", description: error.message, variant: "destructive" }); },
  });

  const uploadLogoMutation = useMutation({
    mutationFn: async ({ schoolId, file }: { schoolId: number; file: File }) => {
      const formData = new FormData();
      formData.append("logo", file);
      const res = await fetch(`/api/admin/schools/${schoolId}/logo`, {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Upload failed");
      }
      return res.json();
    },
    onSuccess: (data: any) => {
      toast({ title: "Logo updated successfully" });
      setLogoFile(null);
      setLogoPreview(data.logoUrl);
      if (logoSchool) setLogoSchool({ ...logoSchool, logoUrl: data.logoUrl });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/schools"] });
    },
    onError: (error: Error) => { toast({ title: "Error", description: error.message, variant: "destructive" }); },
  });

  const removeLogoMutation = useMutation({
    mutationFn: async (schoolId: number) => {
      await apiRequest("DELETE", `/api/admin/schools/${schoolId}/logo`);
    },
    onSuccess: () => {
      toast({ title: "Logo removed" });
      setLogoFile(null);
      setLogoPreview(null);
      if (logoSchool) setLogoSchool({ ...logoSchool, logoUrl: null });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/schools"] });
    },
    onError: (error: Error) => { toast({ title: "Error", description: error.message, variant: "destructive" }); },
  });

  const openEdit = (s: SchoolType) => {
    setName(s.name);
    setLocation(s.location || "");
    setEditSchool(s);
  };

  const openSettings = (s: SchoolType) => {
    setSettingsGrades(s.grades || []);
    setSettingsSections(s.classSections || []);
    setNewGrade("");
    setNewSection("");
    setSettingsSchool(s);
  };

  const openLogoDialog = (s: SchoolType) => {
    setLogoSchool(s);
    setLogoFile(null);
    setLogoPreview(s.logoUrl || null);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedTypes = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml"];
    if (!allowedTypes.includes(file.type)) {
      toast({ title: "Invalid file type", description: "Please use PNG, JPG, GIF, WebP, or SVG.", variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "File too large", description: "Maximum file size is 5MB.", variant: "destructive" });
      return;
    }
    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setLogoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const addGrade = () => {
    const val = newGrade.trim();
    if (val && !settingsGrades.includes(val)) {
      setSettingsGrades([...settingsGrades, val]);
      setNewGrade("");
    }
  };

  const removeGrade = (g: string) => {
    setSettingsGrades(settingsGrades.filter((x) => x !== g));
  };

  const addSection = () => {
    const val = newSection.trim();
    if (val && !settingsSections.includes(val)) {
      setSettingsSections([...settingsSections, val]);
      setNewSection("");
    }
  };

  const removeSection = (s: string) => {
    setSettingsSections(settingsSections.filter((x) => x !== s));
  };

  const renderSchoolForm = (isEdit: boolean) => (
    <div className="space-y-4 pt-2">
      <div>
        <label className="text-sm font-medium">School Name</label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Springfield High School" className="mt-1" data-testid="input-school-name" />
      </div>
      <div>
        <label className="text-sm font-medium">Location</label>
        <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="123 Education Blvd" className="mt-1" data-testid="input-school-location" />
      </div>
      <Button
        onClick={() => isEdit ? editMutation.mutate() : addMutation.mutate()}
        disabled={(isEdit ? editMutation.isPending : addMutation.isPending) || !name}
        className="w-full" data-testid="button-save-school"
      >
        {(isEdit ? editMutation.isPending : addMutation.isPending) ? "Saving..." : isEdit ? "Save Changes" : "Add School"}
      </Button>
    </div>
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">School Management</h1>
          <p className="text-sm text-muted-foreground">Manage schools, grades, and class sections</p>
        </div>
        <Dialog open={showAdd} onOpenChange={(o) => { setShowAdd(o); if (!o) { setName(""); setLocation(""); } }}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-school"><Plus className="mr-2 h-4 w-4" /> Add School</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add School</DialogTitle></DialogHeader>
            {renderSchoolForm(false)}
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2].map((i) => <Skeleton key={i} className="h-40" />)}
        </div>
      ) : !schools || schools.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <School className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-muted-foreground">No schools configured</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {schools.map((s) => (
            <Card key={s.id} data-testid={`card-school-${s.id}`}>
              <CardContent className="p-6">
                <div className="flex items-start gap-3">
                  {s.logoUrl ? (
                    <img src={s.logoUrl} alt={s.name} className="h-10 w-10 rounded-md object-cover flex-shrink-0" data-testid={`img-school-logo-${s.id}`} />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 flex-shrink-0">
                      <School className="h-5 w-5 text-primary" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground" data-testid={`text-school-name-${s.id}`}>{s.name}</p>
                    {s.location && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3 w-3" /> {s.location}
                      </p>
                    )}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon" variant="ghost" data-testid={`button-school-actions-${s.id}`}>
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openLogoDialog(s)} data-testid={`button-logo-school-${s.id}`}>
                        <ImagePlus className="mr-2 h-4 w-4" /> Change Logo
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => openSettings(s)} data-testid={`button-settings-school-${s.id}`}>
                        <Settings className="mr-2 h-4 w-4" /> Grade & Section Settings
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => openEdit(s)} data-testid={`button-edit-school-${s.id}`}>
                        <Pencil className="mr-2 h-4 w-4" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setDeleteSchool(s)} className="text-destructive" data-testid={`button-delete-school-${s.id}`}>
                        <Trash2 className="mr-2 h-4 w-4" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {(s.grades || []).length > 0 && (
                    <Badge variant="secondary" className="text-xs">
                      <GraduationCap className="mr-1 h-3 w-3" /> {(s.grades || []).length} grades
                    </Badge>
                  )}
                  {(s.classSections || []).length > 0 && (
                    <Badge variant="secondary" className="text-xs">
                      <BookOpen className="mr-1 h-3 w-3" /> {(s.classSections || []).length} sections
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!editSchool} onOpenChange={(o) => { if (!o) { setEditSchool(null); setName(""); setLocation(""); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit School</DialogTitle></DialogHeader>
          {renderSchoolForm(true)}
        </DialogContent>
      </Dialog>

      <Dialog open={!!logoSchool} onOpenChange={(o) => { if (!o) { setLogoSchool(null); setLogoFile(null); setLogoPreview(null); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>School Logo - {logoSchool?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="flex flex-col items-center gap-4">
              <div className="relative flex h-24 w-24 items-center justify-center rounded-md border-2 border-dashed border-muted-foreground/30 overflow-visible">
                {logoPreview ? (
                  <img src={logoPreview} alt="Logo preview" className="h-full w-full rounded-md object-cover" data-testid="img-logo-preview" />
                ) : (
                  <School className="h-10 w-10 text-muted-foreground/40" />
                )}
              </div>
              <input
                type="file"
                ref={fileInputRef}
                accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
                className="hidden"
                onChange={handleFileSelect}
                data-testid="input-logo-file"
              />
              <div className="flex flex-wrap gap-2 justify-center">
                <Button
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="button-choose-logo"
                >
                  <Upload className="mr-2 h-4 w-4" /> Choose File
                </Button>
                {logoSchool?.logoUrl && (
                  <Button
                    variant="outline"
                    onClick={() => { if (logoSchool) removeLogoMutation.mutate(logoSchool.id); }}
                    disabled={removeLogoMutation.isPending}
                    data-testid="button-remove-logo"
                  >
                    {removeLogoMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground text-center">PNG, JPG, GIF, WebP, or SVG. Max 5MB.</p>
            </div>
            <Button
              onClick={() => { if (logoSchool && logoFile) uploadLogoMutation.mutate({ schoolId: logoSchool.id, file: logoFile }); }}
              disabled={!logoFile || uploadLogoMutation.isPending}
              className="w-full"
              data-testid="button-upload-logo"
            >
              {uploadLogoMutation.isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Uploading...</>
              ) : "Upload Logo"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!settingsSchool} onOpenChange={(o) => { if (!o) setSettingsSchool(null); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Grade & Section Settings - {settingsSchool?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-6 pt-2">
            <div>
              <div className="flex items-center justify-between gap-4 mb-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Grades</p>
                  <p className="text-xs text-muted-foreground">Define available grade levels for this school</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-3 min-h-[32px]">
                {settingsGrades.map((g) => (
                  <Badge key={g} variant="secondary" className="gap-1 pr-1" data-testid={`badge-grade-${g}`}>
                    Grade {g}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-4 w-4 p-0 no-default-hover-elevate"
                      onClick={() => removeGrade(g)}
                      data-testid={`button-remove-grade-${g}`}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </Badge>
                ))}
                {settingsGrades.length === 0 && (
                  <span className="text-xs text-muted-foreground">No grades configured</span>
                )}
              </div>
              <div className="flex gap-2">
                <Input
                  value={newGrade}
                  onChange={(e) => setNewGrade(e.target.value)}
                  placeholder="e.g., 10 or KG"
                  className="flex-1"
                  data-testid="input-new-grade"
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addGrade(); } }}
                />
                <Button size="sm" onClick={addGrade} disabled={!newGrade.trim()} data-testid="button-add-grade">
                  <Plus className="mr-1 h-3 w-3" /> Add
                </Button>
              </div>
            </div>

            <Separator />

            <div>
              <div className="flex items-center justify-between gap-4 mb-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Class Sections</p>
                  <p className="text-xs text-muted-foreground">Define available class sections for this school</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-3 min-h-[32px]">
                {settingsSections.map((s) => (
                  <Badge key={s} variant="secondary" className="gap-1 pr-1" data-testid={`badge-section-${s}`}>
                    Section {s}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-4 w-4 p-0 no-default-hover-elevate"
                      onClick={() => removeSection(s)}
                      data-testid={`button-remove-section-${s}`}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </Badge>
                ))}
                {settingsSections.length === 0 && (
                  <span className="text-xs text-muted-foreground">No sections configured</span>
                )}
              </div>
              <div className="flex gap-2">
                <Input
                  value={newSection}
                  onChange={(e) => setNewSection(e.target.value)}
                  placeholder="e.g., A, B, C"
                  className="flex-1"
                  data-testid="input-new-section"
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSection(); } }}
                />
                <Button size="sm" onClick={addSection} disabled={!newSection.trim()} data-testid="button-add-section">
                  <Plus className="mr-1 h-3 w-3" /> Add
                </Button>
              </div>
            </div>

            <Button
              onClick={() => saveSettingsMutation.mutate()}
              disabled={saveSettingsMutation.isPending}
              className="w-full"
              data-testid="button-save-settings"
            >
              {saveSettingsMutation.isPending ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteSchool} onOpenChange={(o) => { if (!o) setDeleteSchool(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete School</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deleteSchool?.name}"? This will permanently remove the school and all associated data including students, staff, cases, meetings, and notifications. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleteSchool) deleteMutation.mutate(deleteSchool.id); }} data-testid="button-confirm-delete-school">
              {deleteMutation.isPending ? "Deleting..." : "Delete School"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
