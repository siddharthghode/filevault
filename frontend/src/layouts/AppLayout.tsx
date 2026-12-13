import { useState } from "react";
import {
  Clock,
  FolderOpen,
  Files,
  HardDrive,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";

import { useAuth } from "@/app/AuthContext";
import { StorageMeter } from "@/components/StorageMeter";
import { Button } from "@/components/ui/button";
import { QuickUploadModal } from "@/features/files/QuickUploadModal";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/files", label: "All Files", icon: Files },
  { to: "/folders", label: "My Folders", icon: FolderOpen },
  { to: "/recent", label: "Recent Files", icon: Clock },
  { to: "/upload", label: "Upload", icon: Upload },
  { to: "/storage", label: "Storage Usage", icon: HardDrive },
  { to: "/settings", label: "Account Settings", icon: Settings },
];

export function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-3.5 py-5">
      <div className="space-y-6">
        <Link to="/dashboard" className="flex items-center gap-2.5 px-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-slate-900">FileVault</span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Cloud Storage
            </span>
          </div>
        </Link>

        <Button
          onClick={() => {
            setMobileMenuOpen(false);
            setUploadModalOpen(true);
          }}
          className="w-full justify-center gap-2 shadow-sm"
        >
          <Upload className="h-4 w-4" />
          Upload files
        </Button>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-4">
        {user && (
          <Link
            to="/storage"
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 transition-colors hover:border-indigo-200 hover:bg-indigo-50/30"
          >
            <StorageMeter
              usedBytes={user.profile.storage_used_bytes}
              quotaBytes={user.profile.storage_quota_bytes}
              percent={user.profile.storage_used_percent}
              compact
            />
          </Link>
        )}

        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white p-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {user?.profile.avatar_url ? (
              <img
                src={user.profile.avatar_url}
                alt={user.full_name}
                className="h-8 w-8 rounded-full border border-slate-200 object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                {user?.full_name?.[0]?.toUpperCase() || "U"}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">{user?.full_name}</p>
              <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-slate-500 hover:text-red-600"
            onClick={handleLogout}
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/80 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-72 border-r border-slate-200 bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="text-sm font-medium text-slate-500 hidden sm:inline">
              Private Cloud Workspace
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/files")}
              className="hidden sm:inline-flex"
            >
              Browse files
            </Button>
            <Button size="sm" onClick={() => setUploadModalOpen(true)}>
              <Upload className="h-3.5 w-3.5" />
              Quick upload
            </Button>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      <QuickUploadModal open={uploadModalOpen} onOpenChange={setUploadModalOpen} />
    </div>
  );
}
