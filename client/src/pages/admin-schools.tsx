import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, School, MapPin, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import type { School as SchoolType } from "@shared/schema";

export default function AdminSchoolsPage() {
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [editSchool, setEditSchool] = useState<SchoolType | null>(null);
  const [deleteSchool, setDeleteSchool] = useState<SchoolType | null>(null);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");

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
    mutationFn: async () => {
      if (!deleteSchool) return;
      await apiRequest("DELETE", `/api/admin/schools/${deleteSchool.id}`);
    },
    onSuccess: () => {
      toast({ title: "School deleted" });
      setDeleteSchool(null);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/schools"] });
    },
    onError: (error: Error) => { toast({ title: "Error", description: error.message, variant: "destructive" }); },
  });

  const openEdit = (s: SchoolType) => {
    setName(s.name);
    setLocation(s.location || "");
    setEditSchool(s);
  };

  function SchoolForm({ isEdit }: { isEdit: boolean }) {
    return (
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
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">School Management</h1>
          <p className="text-sm text-muted-foreground">Manage schools and multi-tenant setup</p>
        </div>
        <Dialog open={showAdd} onOpenChange={(o) => { setShowAdd(o); if (!o) { setName(""); setLocation(""); } }}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-school"><Plus className="mr-2 h-4 w-4" /> Add School</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add School</DialogTitle></DialogHeader>
            <SchoolForm isEdit={false} />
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
                    <img src={s.logoUrl} alt={s.name} className="h-10 w-10 rounded-md object-cover" />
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
                      <DropdownMenuItem onClick={() => openEdit(s)} data-testid={`button-edit-school-${s.id}`}>
                        <Pencil className="mr-2 h-4 w-4" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setDeleteSchool(s)} className="text-destructive" data-testid={`button-delete-school-${s.id}`}>
                        <Trash2 className="mr-2 h-4 w-4" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!editSchool} onOpenChange={(o) => { if (!o) { setEditSchool(null); setName(""); setLocation(""); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit School</DialogTitle></DialogHeader>
          <SchoolForm isEdit={true} />
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteSchool} onOpenChange={(o) => { if (!o) setDeleteSchool(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete School</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deleteSchool?.name}"? This will remove the school and may affect associated staff and students. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteMutation.mutate()} data-testid="button-confirm-delete-school">
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
