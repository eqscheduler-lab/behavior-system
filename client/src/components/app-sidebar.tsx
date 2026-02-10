import { useLocation, Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import type { StaffProfile, School } from "@shared/schema";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  FileText,
  Users,
  Calendar,
  BarChart3,
  Settings,
  Shield,
  GraduationCap,
  ClipboardList,
  Bell,
  LogOut,
  School as SchoolIcon,
  Search,
  Building2,
  KeyRound,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  principal: "Principal",
  vp_academic: "VP Academic",
  vp_operations: "VP Operations",
  school_coordinator: "School Coordinator",
  teacher: "Teacher",
  counselor: "Counselor",
  directorate: "Directorate",
};

function getNavItems(role: string) {
  const items = [];

  items.push({
    title: "Dashboard",
    url: "/dashboard",
    icon: LayoutDashboard,
  });

  if (role === "directorate") {
    items.push({
      title: "All Campuses",
      url: "/directorate",
      icon: Building2,
    });
  }

  if (role === "teacher") {
    items.push({
      title: "New Case",
      url: "/cases/new",
      icon: FileText,
    });
  }

  items.push({
    title: "Cases",
    url: "/cases",
    icon: ClipboardList,
  });

  items.push({
    title: "Student History",
    url: "/student-history",
    icon: Search,
  });

  if (role === "counselor") {
    items.push({
      title: "Meetings",
      url: "/meetings",
      icon: Calendar,
    });
  }

  if (["principal", "vp_academic", "vp_operations", "super_admin", "school_coordinator", "directorate"].includes(role)) {
    items.push({
      title: "Approvals",
      url: "/approvals",
      icon: Shield,
    });
  }

  if (["principal", "vp_academic", "vp_operations", "super_admin", "school_coordinator", "directorate"].includes(role)) {
    items.push({
      title: "Analytics",
      url: "/analytics",
      icon: BarChart3,
    });
  }

  items.push({
    title: "Notifications",
    url: "/notifications",
    icon: Bell,
  });

  if (["super_admin", "principal", "school_coordinator", "directorate"].includes(role)) {
    items.push({
      title: "Staff",
      url: "/admin/staff",
      icon: Users,
    });
    items.push({
      title: "Students",
      url: "/admin/students",
      icon: GraduationCap,
    });
  }

  if (["super_admin", "directorate"].includes(role)) {
    items.push({
      title: "Schools",
      url: "/admin/schools",
      icon: SchoolIcon,
    });
  }

  if (["super_admin", "school_coordinator", "directorate"].includes(role)) {
    items.push({
      title: "Settings",
      url: "/admin/settings",
      icon: Settings,
    });
  }

  return items;
}

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();

  const { data: profile } = useQuery<StaffProfile>({
    queryKey: ["/api/staff/me"],
    enabled: !!user,
  });

  const { data: school } = useQuery<School>({
    queryKey: ["/api/schools/current"],
    enabled: !!profile,
  });

  const { data: unreadCount } = useQuery<{ count: number }>({
    queryKey: ["/api/notifications/unread-count"],
    enabled: !!user,
  });

  const role = profile?.role || "teacher";
  const navItems = getNavItems(role);

  const initials = user
    ? `${(user.firstName || "")[0] || ""}${(user.lastName || "")[0] || ""}`.toUpperCase() || "U"
    : "U";

  const displaySchoolName = role === "directorate" ? "Directorate" : (school?.name || "Behavior System");

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-3">
          {role === "directorate" ? (
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-chart-4">
              <Building2 className="h-4 w-4 text-primary-foreground" />
            </div>
          ) : school?.logoUrl ? (
            <img
              src={school.logoUrl}
              alt={school.name}
              className="h-8 w-8 rounded-md object-cover"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
              <SchoolIcon className="h-4 w-4 text-primary-foreground" />
            </div>
          )}
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold truncate" data-testid="text-school-name">
              {displaySchoolName}
            </span>
            <span className="text-xs text-muted-foreground truncate">
              {role === "directorate" ? "All Campuses Overview" : "Student Management"}
            </span>
          </div>
        </div>
      </SidebarHeader>

      <Separator className="mx-4 w-auto" />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive = location === item.url || location.startsWith(item.url + "/");
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      data-active={isActive}
                      className={isActive ? "bg-sidebar-accent" : ""}
                    >
                      <Link href={item.url} data-testid={`link-nav-${item.title.toLowerCase().replace(/\s/g, "-")}`}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                        {item.title === "Notifications" && unreadCount && unreadCount.count > 0 && (
                          <Badge variant="destructive" className="ml-auto text-xs">
                            {unreadCount.count}
                          </Badge>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4">
        <Separator className="mb-3" />
        <div className="flex items-center gap-3">
          <Avatar className="h-8 w-8">
            <AvatarImage src={user?.profileImageUrl || ""} />
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-sm font-medium truncate" data-testid="text-user-name">
              {user?.firstName} {user?.lastName}
            </span>
            <span className="text-xs text-muted-foreground truncate">
              {roleLabels[role] || role}
            </span>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => logout()}
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
        <Link href="/change-password" data-testid="link-nav-change-password">
          <SidebarMenuButton
            data-active={location === "/change-password"}
            className={`mt-2 w-full ${location === "/change-password" ? "bg-sidebar-accent" : ""}`}
          >
            <KeyRound className="h-4 w-4" />
            <span>Change Password</span>
          </SidebarMenuButton>
        </Link>
      </SidebarFooter>
    </Sidebar>
  );
}
