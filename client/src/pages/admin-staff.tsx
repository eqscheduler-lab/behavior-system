import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Search, Users } from "lucide-react";
import { useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

interface StaffWithUser {
  id: number;
  staffId: string;
  role: string;
  department: string | null;
  isActive: boolean;
  userId: string;
  username: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
}

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  principal: "Principal",
  vp_academic: "VP Academic",
  vp_operations: "VP Operations",
  teacher: "Teacher",
  counselor: "Counselor",
};

const roleColors: Record<string, string> = {
  super_admin: "bg-chart-5/10 text-chart-5",
  principal: "bg-chart-4/10 text-chart-4",
  vp_academic: "bg-chart-1/10 text-chart-1",
  vp_operations: "bg-chart-3/10 text-chart-3",
  teacher: "bg-chart-2/10 text-chart-2",
  counselor: "bg-primary/10 text-primary",
};

export default function AdminStaffPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState("teacher");
  const [newStaffId, setNewStaffId] = useState("");
  const [newDepartment, setNewDepartment] = useState("");

  const { data: staff, isLoading } = useQuery<StaffWithUser[]>({
    queryKey: ["/api/admin/staff"],
  });

  const addStaffMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/admin/staff", {
        username: newUsername,
        email: newEmail,
        role: newRole,
        staffId: newStaffId,
        department: newDepartment,
      });
    },
    onSuccess: () => {
      toast({ title: "Staff member added" });
      setShowAdd(false);
      setNewUsername("");
      setNewEmail("");
      setNewRole("teacher");
      setNewStaffId("");
      setNewDepartment("");
      queryClient.invalidateQueries({ queryKey: ["/api/admin/staff"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const filtered = (staff || []).filter((s) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      (s.firstName?.toLowerCase() || "").includes(term) ||
      (s.lastName?.toLowerCase() || "").includes(term) ||
      (s.email?.toLowerCase() || "").includes(term) ||
      s.staffId.toLowerCase().includes(term) ||
      s.username.toLowerCase().includes(term)
    );
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Staff Management</h1>
          <p className="text-sm text-muted-foreground">Manage staff accounts and roles</p>
        </div>
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-staff">
              <Plus className="mr-2 h-4 w-4" /> Add Staff
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Staff Member</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div>
                <label className="text-sm font-medium">Username</label>
                <Input
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="jsmith"
                  className="mt-1"
                  data-testid="input-staff-username"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Email</label>
                <Input
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="staff@school.com"
                  className="mt-1"
                  data-testid="input-staff-email"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Staff ID</label>
                <Input
                  value={newStaffId}
                  onChange={(e) => setNewStaffId(e.target.value)}
                  placeholder="STF-001"
                  className="mt-1"
                  data-testid="input-staff-id"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Role</label>
                <Select value={newRole} onValueChange={setNewRole}>
                  <SelectTrigger className="mt-1" data-testid="select-staff-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="teacher">Teacher</SelectItem>
                    <SelectItem value="counselor">Counselor</SelectItem>
                    <SelectItem value="vp_academic">VP Academic</SelectItem>
                    <SelectItem value="vp_operations">VP Operations</SelectItem>
                    <SelectItem value="principal">Principal</SelectItem>
                    <SelectItem value="super_admin">Super Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Department</label>
                <Input
                  value={newDepartment}
                  onChange={(e) => setNewDepartment(e.target.value)}
                  placeholder="Science"
                  className="mt-1"
                />
              </div>
              <Button
                onClick={() => addStaffMutation.mutate()}
                disabled={addStaffMutation.isPending || !newUsername || !newEmail || !newStaffId}
                className="w-full"
                data-testid="button-save-staff"
              >
                {addStaffMutation.isPending ? "Adding..." : "Add Staff Member"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search staff..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
          data-testid="input-search-staff"
        />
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
                <div key={s.id} className="flex items-center gap-4 px-6 py-4">
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="text-xs">
                      {(s.firstName?.[0] || "") + (s.lastName?.[0] || "")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {s.firstName} {s.lastName}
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
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
