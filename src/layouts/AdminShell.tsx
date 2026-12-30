"use client";

import {
  Activity,
  Award,
  Building2,
  CalendarClock,
  ClipboardList,
  CreditCard,
  FileText,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Stethoscope,
  TestTube2,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ComponentType, type ReactNode } from "react";
import { ToastProvider } from "@/components/admin/ToastProvider";
import { BrandMark } from "@/components/shared/BrandMark";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn } from "@/lib/utils/cn";

interface NavItem {
  label: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/admin/dashboard/", icon: LayoutDashboard },
    ],
  },
  {
    label: "Healthcare",
    items: [
      { label: "Doctors", href: "/admin/doctors/", icon: Stethoscope },
      { label: "Specialities", href: "/admin/specialities/", icon: Award },
      { label: "Branches", href: "/admin/branches/", icon: Building2 },
    ],
  },
  {
    label: "Diagnostics",
    items: [
      { label: "Diagnostic Tests", href: "/admin/diagnostic-tests/", icon: TestTube2 },
      { label: "Categories", href: "/admin/categories/", icon: FolderTree },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Appointments & Queue", href: "/admin/appointments/", icon: ClipboardList },
      { label: "Payments", href: "/admin/payments/", icon: CreditCard },
      { label: "Reports", href: "/admin/reports/", icon: FileText },
      { label: "Doctor Schedules", href: "/admin/schedules/", icon: CalendarClock },
      { label: "Contact Inquiries", href: "/admin/contact-inquiries/", icon: MessageSquare },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Settings", href: "/admin/settings/", icon: Settings },
      { label: "Audit Logs", href: "/admin/audit-logs/", icon: Activity },
    ],
  },
];

function findCurrentLabel(pathname: string): { group: string; page: string } {
  for (const group of ADMIN_NAV_GROUPS) {
    for (const item of group.items) {
      const normalized = item.href.replace(/\/$/, "");
      if (pathname === item.href || pathname === normalized) {
        return { group: group.label, page: item.label };
      }
    }
  }
  return { group: "Operations", page: "Admin Console" };
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, signOut } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const current = findCurrentLabel(pathname);

  async function handleSignOut() {
    await signOut();
    router.replace("/login/");
  }

  function renderNavList(isCollapsed: boolean, onNavigate?: () => void) {
    return (
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            {!isCollapsed ? (
              <p className="px-2.5 pb-1 font-label text-[11px] font-semibold uppercase tracking-[0.06em] text-outline">
                {group.label}
              </p>
            ) : null}
            {group.items.map((item) => {
              const Icon = item.icon;
              const normalized = item.href.replace(/\/$/, "");
              const isActive = pathname === item.href || pathname === normalized;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={isCollapsed ? item.label : undefined}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 font-label text-[13px] font-medium transition-colors duration-100",
                    isCollapsed && "justify-center px-2",
                    isActive
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-variant hover:bg-surface-low hover:text-primary-container",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!isCollapsed ? <span className="truncate">{item.label}</span> : null}
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    );
  }

  return (
    <ToastProvider>
      <div className="min-h-screen flex bg-background overflow-x-hidden">
        {/* Desktop Persistent Collapsible Sidebar */}
        <aside
          className={cn(
            "hidden lg:flex shrink-0 flex-col border-r border-outline-variant bg-surface-lowest transition-[width] duration-150",
            collapsed ? "w-[68px]" : "w-60",
          )}
        >
          <div
            className={cn(
              "h-14 flex items-center border-b border-outline-variant px-3.5",
              collapsed ? "justify-center" : "justify-between",
            )}
          >
            {!collapsed ? (
              <BrandMark compact subtitle="Operations" href="/admin/dashboard/" />
            ) : null}
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-on-surface-variant hover:bg-surface-low hover:text-primary-container cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {renderNavList(collapsed)}

          <div className="border-t border-outline-variant p-3">
            <Link
              href="/"
              title={collapsed ? "Public Site" : undefined}
              className={cn(
                "block rounded-[6px] px-2.5 py-1.5 text-[12px] font-medium text-secondary hover:bg-surface-low",
                collapsed && "text-center px-1",
              )}
            >
              {collapsed ? "Site" : "← View Public Site"}
            </Link>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-primary/40"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 flex w-64 max-w-[85vw] flex-col border-r border-outline-variant bg-surface-lowest">
              <div className="flex h-14 items-center justify-between border-b border-outline-variant px-4">
                <BrandMark compact subtitle="Operations" href="/admin/dashboard/" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-on-surface-variant hover:bg-surface-low"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderNavList(false, () => setMobileOpen(false))}
            </aside>
          </div>
        ) : null}

        {/* Main Column */}
        <div className="flex flex-1 min-w-0 flex-col">
          {/* Compact Topbar */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-outline-variant bg-surface-lowest px-4 lg:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex lg:hidden h-8 w-8 items-center justify-center rounded-[6px] border border-outline-variant text-primary-container hover:bg-surface-low"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2 text-[13px] truncate">
                <span className="hidden sm:inline text-on-surface-variant">
                  {current.group}
                </span>
                <span className="hidden sm:inline text-outline">/</span>
                <span className="font-display font-semibold text-primary-container truncate">
                  {current.page}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {user ? (
                <div className="hidden sm:block text-right leading-tight">
                  <p className="font-label text-[12px] font-medium text-primary-container">
                    {profile?.full_name ?? "Administrator"}
                  </p>
                  <p className="font-mono text-[11px] text-on-surface-variant">
                    {user.email}
                  </p>
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-outline-variant px-2.5 font-label text-[12px] font-medium text-on-surface-variant hover:border-error hover:text-error cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </header>

          <main className="flex-1 px-4 py-5 lg:px-6 lg:py-6">
            <div className="mx-auto max-w-[1360px]">{children}</div>
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
