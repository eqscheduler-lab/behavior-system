import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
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
import { Shield, Plus, Trash2, Settings, Lock } from "lucide-react";
import { useState } from "react";

const PAGE_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  cases: "Cases List",
  "cases.new": "Create New Case",
  student_history: "Student History",
  approvals: "Approvals",
  analytics: "Analytics",
  notifications: "Notifications",
  "admin.staff": "Manage Staff",
  "admin.students": "Manage Students",
  "admin.schools": "Manage Schools",
  "admin.settings": "System Settings",
  "admin.roles": "Roles & Permissions",
  directorate: "Cross-Campus Overview",
  meetings: "Meetings",
};

interface RolesSummary {
  builtInRoles: { name: string; type: "built_in"; defaultPages: string[] }[];
  customRoles: { id: number; name: string; description: string | null; type: "custom"; schoolId: number | null }[];
  allPageKeys: string[];
}

export default function AdminRolesPage() {
  const { toast } = useToast();
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [selectedRoleType, setSelectedRoleType] = useState<"built_in" | "custom">("built_in");
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDescription, setNewRoleDescription] = useState("");

  const { data: summary, isLoading } = useQuery<RolesSummary>({
    queryKey: ["/api/admin/roles-summary"],
  });

  const { data: rolePerms, isLoading: permsLoading } = useQuery<any[]>({
    queryKey: ["/api/admin/role-permissions", selectedRole],
    enabled: !!selectedRole,
    queryFn: async () => {
      const res = await fetch(`/api/admin/role-permissions?roleName=${encodeURIComponent(selectedRole!)}`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const handleSelectRole = (roleName: string, type: "built_in" | "custom") => {
    setSelectedRole(roleName);
    setSelectedRoleType(type);
  };

  const handlePermsLoaded = () => {
    if (rolePerms && summary) {
      const permMap: Record<string, boolean> = {};
      for (const pk of summary.allPageKeys) {
        const found = rolePerms.find((p: any) => p.pageKey === pk);
        permMap[pk] = found ? found.allowed : false;
      }
      setPermissions(permMap);
    }
  };

  if (rolePerms && Object.keys(permissions).length === 0 && summary) {
    handlePermsLoaded();
  }

  if (rolePerms && selectedRole) {
    const currentPermMap: Record<string, boolean> = {};
    for (const pk of summary?.allPageKeys || []) {
      const found = rolePerms.find((p: any) => p.pageKey === pk);
      currentPermMap[pk] = found ? found.allowed : false;
    }
    const needsUpdate = Object.keys(currentPermMap).some(k => permissions[k] === undefined);
    if (needsUpdate) {
      handlePermsLoaded();
    }
  }

  const savePermsMutation = useMutation({
    mutationFn: async () => {
      const permsArray = Object.entries(permissions).map(([pageKey, allowed]) => ({
        pageKey,
        allowed,
      }));
      await apiRequest("POST", "/api/admin/role-permissions", {
        roleName: selectedRole,
        permissions: permsArray,
      });
    },
    onSuccess: () => {
      toast({ title: "Permissions saved" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/role-permissions", selectedRole] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/roles-summary"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const createRoleMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/admin/custom-roles", {
        name: newRoleName,
        description: newRoleDescription,
      });
    },
    onSuccess: () => {
      toast({ title: "Custom role created" });
      setNewRoleName("");
      setNewRoleDescription("");
      setShowCreateDialog(false);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/roles-summary"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteRoleMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/custom-roles/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Custom role deleted" });
      setSelectedRole(null);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/roles-summary"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const roleLabel = (name: string) => {
    return name
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Roles & Permissions</h1>
          <p className="text-sm text-muted-foreground">
            Create custom roles and manage page access permissions for all roles
          </p>
        </div>
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-role">
              <Plus className="h-4 w-4 mr-2" /> Create Role
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Custom Role</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div>
                <label className="text-sm font-medium text-foreground">Role Name</label>
                <Input
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="e.g. department_head"
                  className="mt-1"
                  data-testid="input-role-name"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Description</label>
                <Textarea
                  value={newRoleDescription}
                  onChange={(e) => setNewRoleDescription(e.target.value)}
                  placeholder="Describe this role's purpose..."
                  className="mt-1"
                  data-testid="input-role-description"
                />
              </div>
              <Button
                onClick={() => createRoleMutation.mutate()}
                disabled={!newRoleName || createRoleMutation.isPending}
                className="w-full"
                data-testid="button-submit-role"
              >
                {createRoleMutation.isPending ? "Creating..." : "Create Role"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="h-4 w-4" /> Built-in Roles
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {summary?.builtInRoles.map((role) => (
                  <button
                    key={role.name}
                    onClick={() => {
                      setPermissions({});
                      handleSelectRole(role.name, "built_in");
                    }}
                    className={`w-full text-left px-4 py-3 hover-elevate flex items-center justify-between gap-2 ${
                      selectedRole === role.name ? "bg-accent" : ""
                    }`}
                    data-testid={`button-role-${role.name}`}
                  >
                    <div className="flex items-center gap-2">
                      <Lock className="h-3 w-3 text-muted-foreground" />
                      <span className="text-sm font-medium">{roleLabel(role.name)}</span>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {role.defaultPages.length} pages
                    </Badge>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {summary && summary.customRoles.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Settings className="h-4 w-4" /> Custom Roles
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y">
                  {summary.customRoles.map((role) => (
                    <div
                      key={role.id}
                      className={`flex items-center justify-between gap-2 px-4 py-3 ${
                        selectedRole === role.name ? "bg-accent" : ""
                      }`}
                    >
                      <button
                        onClick={() => {
                          setPermissions({});
                          handleSelectRole(role.name, "custom");
                        }}
                        className="flex-1 text-left hover-elevate"
                        data-testid={`button-custom-role-${role.id}`}
                      >
                        <span className="text-sm font-medium">{roleLabel(role.name)}</span>
                        {role.description && (
                          <p className="text-xs text-muted-foreground truncate">{role.description}</p>
                        )}
                      </button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteRoleMutation.mutate(role.id)}
                        data-testid={`button-delete-role-${role.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-2">
          {selectedRole ? (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <CardTitle className="text-base">
                    Permissions for: <span className="text-chart-1">{roleLabel(selectedRole)}</span>
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant={selectedRoleType === "built_in" ? "secondary" : "default"}>
                      {selectedRoleType === "built_in" ? "Built-in" : "Custom"}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-1">
                {permsLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Skeleton key={i} className="h-10" />
                    ))}
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-muted-foreground mb-4">
                      Toggle which pages this role can access. Changes take effect after saving.
                    </p>
                    <div className="space-y-1">
                      {summary?.allPageKeys.map((pageKey) => (
                        <div
                          key={pageKey}
                          className="flex items-center justify-between gap-4 rounded-md border p-3"
                          data-testid={`perm-row-${pageKey}`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground">
                              {PAGE_LABELS[pageKey] || pageKey}
                            </span>
                            <span className="text-xs text-muted-foreground">({pageKey})</span>
                          </div>
                          <Switch
                            checked={permissions[pageKey] ?? false}
                            onCheckedChange={(checked) =>
                              setPermissions((prev) => ({ ...prev, [pageKey]: checked }))
                            }
                            data-testid={`switch-perm-${pageKey}`}
                          />
                        </div>
                      ))}
                    </div>
                    <Separator className="my-4" />
                    <Button
                      onClick={() => savePermsMutation.mutate()}
                      disabled={savePermsMutation.isPending}
                      className="w-full"
                      data-testid="button-save-permissions"
                    >
                      {savePermsMutation.isPending ? "Saving..." : "Save Permissions"}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <Shield className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  Select a role from the left panel to view and modify its page permissions
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
