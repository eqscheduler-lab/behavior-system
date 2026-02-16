import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { User, Mail, Building2, Briefcase, Shield, Camera, Trash2, Save, IdCard, Calendar } from "lucide-react";
import { useState, useRef, useEffect } from "react";

interface ProfileData {
  id: string;
  username: string;
  fullName: string | null;
  email: string | null;
  profileImageUrl: string | null;
  createdAt: string | null;
  staffId: string | null;
  role: string | null;
  department: string | null;
  schoolId: number | null;
  schoolName: string | null;
  isActive: boolean;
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

export default function ProfilePage() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("");

  const { data: profile, isLoading } = useQuery<ProfileData>({
    queryKey: ["/api/profile"],
  });

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || "");
      setEmail(profile.email || "");
      setDepartment(profile.department || "");
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("PATCH", "/api/profile", { fullName, email, department });
    },
    onSuccess: () => {
      toast({ title: "Profile updated successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      setIsEditing(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const uploadPictureMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("picture", file);
      const res = await fetch("/api/profile/picture", {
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
    onSuccess: () => {
      toast({ title: "Profile picture updated" });
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const removePictureMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", "/api/profile/picture");
    },
    onSuccess: () => {
      toast({ title: "Profile picture removed" });
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: "Error", description: "File size must be under 5MB", variant: "destructive" });
        return;
      }
      uploadPictureMutation.mutate(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    if (profile) {
      setFullName(profile.fullName || "");
      setEmail(profile.email || "");
      setDepartment(profile.department || "");
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 max-w-3xl mx-auto space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  if (!profile) return null;

  const initials = (profile.fullName || "U").charAt(0).toUpperCase();
  const memberSince = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
    : "N/A";

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground" data-testid="text-profile-title">My Profile</h1>
        <p className="text-sm text-muted-foreground">View and manage your account information</p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            <div className="relative group">
              <Avatar className="h-24 w-24">
                <AvatarImage src={profile.profileImageUrl || ""} data-testid="img-profile-avatar" />
                <AvatarFallback className="text-2xl font-semibold">{initials}</AvatarFallback>
              </Avatar>
              <div className="absolute inset-0 flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  size="icon"
                  variant="secondary"
                  className="h-8 w-8 rounded-full shadow-md"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadPictureMutation.isPending}
                  data-testid="button-upload-picture"
                >
                  <Camera className="h-4 w-4" />
                </Button>
                {profile.profileImageUrl && (
                  <Button
                    size="icon"
                    variant="destructive"
                    className="h-8 w-8 rounded-full shadow-md"
                    onClick={() => removePictureMutation.mutate()}
                    disabled={removePictureMutation.isPending}
                    data-testid="button-remove-picture"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                className="hidden"
                onChange={handleFileSelect}
                data-testid="input-profile-picture"
              />
            </div>

            <div className="flex-1 text-center sm:text-left space-y-1">
              <h2 className="text-xl font-semibold text-foreground" data-testid="text-profile-name">
                {profile.fullName || "Unnamed User"}
              </h2>
              <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                <Badge variant="default" data-testid="badge-profile-role">
                  {roleLabels[profile.role || ""] || profile.role || "No Role"}
                </Badge>
                <Badge variant={profile.isActive ? "secondary" : "destructive"} data-testid="badge-profile-status">
                  {profile.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
              {profile.schoolName && (
                <p className="text-sm text-muted-foreground flex items-center justify-center sm:justify-start gap-1.5">
                  <Building2 className="h-3.5 w-3.5" />
                  {profile.schoolName}
                </p>
              )}
              <p className="text-xs text-muted-foreground flex items-center justify-center sm:justify-start gap-1.5">
                <Calendar className="h-3 w-3" />
                Member since {memberSince}
              </p>
            </div>

            <div className="sm:self-start">
              {!isEditing ? (
                <Button onClick={() => setIsEditing(true)} data-testid="button-edit-profile">
                  Edit Profile
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => updateMutation.mutate()}
                    disabled={updateMutation.isPending}
                    data-testid="button-save-profile"
                  >
                    <Save className="h-4 w-4 mr-1.5" />
                    {updateMutation.isPending ? "Saving..." : "Save"}
                  </Button>
                  <Button variant="outline" onClick={handleCancelEdit} data-testid="button-cancel-edit">
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <IdCard className="h-4 w-4" /> Account Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">User ID</label>
              <div className="mt-1 flex items-center gap-2">
                <Input
                  value={profile.id}
                  disabled
                  className="font-mono text-sm bg-muted"
                  data-testid="input-profile-id"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Username</label>
              <div className="mt-1">
                <Input
                  value={profile.username}
                  disabled
                  className="font-mono text-sm bg-muted"
                  data-testid="input-profile-username"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Staff ID</label>
              <div className="mt-1">
                <Input
                  value={profile.staffId || "N/A"}
                  disabled
                  className="text-sm bg-muted"
                  data-testid="input-profile-staff-id"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-4 w-4" /> Personal Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Full Name</label>
              <div className="mt-1">
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={!isEditing}
                  placeholder="Enter your full name"
                  className={isEditing ? "" : "bg-muted"}
                  data-testid="input-profile-fullname"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Email</label>
              <div className="mt-1">
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={!isEditing}
                  placeholder="Enter your email"
                  className={isEditing ? "" : "bg-muted"}
                  data-testid="input-profile-email"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Department</label>
              <div className="mt-1">
                <Input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  disabled={!isEditing}
                  placeholder="Enter your department"
                  className={isEditing ? "" : "bg-muted"}
                  data-testid="input-profile-department"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="h-4 w-4" /> Role & Access
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Role</label>
              <p className="mt-1 text-sm font-medium text-foreground" data-testid="text-profile-role">
                {roleLabels[profile.role || ""] || profile.role || "Not Assigned"}
              </p>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">School</label>
              <p className="mt-1 text-sm font-medium text-foreground" data-testid="text-profile-school">
                {profile.schoolName || (profile.role === "super_admin" ? "All Campuses" : "Not Assigned")}
              </p>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</label>
              <p className="mt-1">
                <Badge variant={profile.isActive ? "secondary" : "destructive"}>
                  {profile.isActive ? "Active" : "Inactive"}
                </Badge>
              </p>
            </div>
          </div>
          <Separator className="my-4" />
          <p className="text-xs text-muted-foreground">
            Role and school assignments are managed by your administrator. Contact your School Coordinator or Super Admin to request changes.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
