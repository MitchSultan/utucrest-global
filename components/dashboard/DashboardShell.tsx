"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpenText,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  ChevronDown,
  ClipboardList,
  Command,
  HeartHandshake,
  History,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sun,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Toaster } from "sonner";
import { logout } from "@/app/login/actions";
import { createClient } from "@/utils/supabase/client";
import { formatDateKE } from "@/lib/kenya";

export interface ShellNotificationItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  createdAt: string;
  kind: "candidate" | "inquiry";
}

export interface ShellNotifications {
  unreviewedCandidatesCount: number;
  newInquiriesCount: number;
  todayInterviewsCount: number;
  openGrievancesCount: number;
  items: ShellNotificationItem[];
}

interface NavItemConfig {
  href: string;
  label: string;
  icon: LucideIcon;
  badgeKey?: "candidates" | "inquiries" | "schedule" | "welfare";
}

const navigationGroups: {
  label: string;
  items: NavItemConfig[];
}[] = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/dashboard/reports", label: "Reports & Analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Recruitment",
    items: [
      { href: "/dashboard/candidates", label: "Candidates", icon: Users, badgeKey: "candidates" },
      { href: "/dashboard/applications", label: "Applications", icon: ClipboardList },
      { href: "/dashboard/pipeline", label: "Pipeline", icon: Kanban },
      { href: "/dashboard/jobs", label: "Jobs", icon: BriefcaseBusiness },
      { href: "/dashboard/schedule", label: "Interviews & Schedule", icon: CalendarClock, badgeKey: "schedule" },
      { href: "/dashboard/messages", label: "Messages", icon: MessageSquareText },
    ],
  },
  {
    label: "Clients & Care",
    items: [
      { href: "/dashboard/employers", label: "Employers & Clients", icon: Building2 },
      { href: "/dashboard/training", label: "Training & Welfare", icon: HeartHandshake, badgeKey: "welfare" },
    ],
  },
  {
    label: "Content & Intake",
    items: [
      { href: "/dashboard/insights", label: "Blog & insights", icon: BookOpenText },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/dashboard/history", label: "History", icon: History },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ],
  },
];

interface SearchResults {
  candidates: { id: string; first_name: string; last_name: string; email: string; current_title: string | null; status: string }[];
  jobs: { id: string; title: string; employer: string; location: string; status: string }[];
  employers: { id: string; name: string; sector: string | null; corridor: string; status: string }[];
}

export function DashboardShell({
  children,
  email,
  notifications,
}: {
  children: React.ReactNode;
  email: string;
  notifications?: ShellNotifications;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResults>({
    candidates: [],
    jobs: [],
    employers: [],
  });
  const [isSearching, setIsSearching] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const commandInput = useRef<HTMLInputElement>(null);

  const allNavItems = useMemo(
    () => navigationGroups.flatMap((group) => group.items),
    [],
  );

  const currentPage =
    allNavItems.find((item) =>
      item.href === "/dashboard"
        ? pathname === item.href
        : pathname.startsWith(item.href),
    )?.label ?? "Dashboard";

  const commandItems = useMemo(
    () =>
      allNavItems.filter((item) =>
        item.label.toLowerCase().includes(search.toLowerCase()),
      ),
    [allNavItems, search],
  );

  const badgeFor = (key?: NavItemConfig["badgeKey"]) => {
    if (!notifications || !key) return 0;
    if (key === "candidates") return notifications.unreviewedCandidatesCount;
    if (key === "inquiries") return notifications.newInquiriesCount;
    if (key === "schedule") return notifications.todayInterviewsCount;
    if (key === "welfare") return notifications.openGrievancesCount;
    return 0;
  };

  const totalAlertCount = notifications
    ? notifications.unreviewedCandidatesCount +
      notifications.newInquiriesCount +
      notifications.todayInterviewsCount +
      notifications.openGrievancesCount
    : 0;

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
      if (event.key === "Escape") {
        setCommandOpen(false);
        setNotificationsOpen(false);
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    if (commandOpen) commandInput.current?.focus();
  }, [commandOpen]);

  // Session expiry watcher
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      return;
    }
    const supabase = createClient();
    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        router.push("/login?reason=expired");
      }
    });
    return () => subscription.subscription.unsubscribe();
  }, [router]);

  // Debounced global entity search across candidates, jobs, employers
  useEffect(() => {
    const trimmed = search.trim();
    if (!commandOpen || trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/dashboard/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as SearchResults;
          setSearchResults(data);
        }
      } catch {
        // Ignore abort errors
      } finally {
        setIsSearching(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [commandOpen, search]);

  return (
    <div className="admin-shell min-h-screen" data-theme={darkMode ? "dark" : "light"}>
      <Toaster theme={darkMode ? "dark" : "light"} position="top-right" richColors />

      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-ink/50 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`admin-sidebar fixed inset-y-0 left-0 z-50 flex flex-col border-r transition-all duration-200 ${
          collapsed ? "w-[76px]" : "w-64"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="flex h-[76px] shrink-0 items-center justify-between border-b px-4">
          <Link
            href="/dashboard"
            className="flex min-w-0 items-center gap-3"
            aria-label="UtuCrest dashboard home"
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-deep-teal text-white shadow-sm">
              <BriefcaseBusiness className="size-5" aria-hidden="true" />
            </span>
            {!collapsed && (
              <span className="min-w-0">
                <span className="block truncate font-display text-sm font-bold text-ink">UtuCrest</span>
                <span className="mt-0.5 block text-[10px] font-medium tracking-wide text-charcoal/60">
                  RECRUITMENT ATS
                </span>
              </span>
            )}
          </Link>
          <button
            type="button"
            className="hidden rounded-lg p-2 text-charcoal/70 transition hover:bg-mist hover:text-ink lg:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
          <button
            type="button"
            className="rounded-lg p-2 text-charcoal/70 hover:bg-mist lg:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5" aria-label="Dashboard navigation">
          {navigationGroups.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-charcoal/50">
                  {group.label}
                </p>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/dashboard"
                      ? pathname === item.href
                      : pathname.startsWith(item.href);
                  const badgeCount = badgeFor(item.badgeKey);

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? item.label : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={`relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition ${
                          active
                            ? "admin-nav-active"
                            : "text-charcoal/75 hover:bg-mist hover:text-ink"
                        } ${collapsed ? "justify-center" : ""}`}
                      >
                        <Icon className="size-[17px] shrink-0" aria-hidden="true" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                        {!collapsed && badgeCount > 0 && (
                          <span
                            className={`ml-auto inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                              item.badgeKey === "welfare"
                                ? "bg-terracotta/15 text-terracotta"
                                : "bg-deep-teal/15 text-deep-teal"
                            }`}
                          >
                            {badgeCount > 99 ? "99+" : badgeCount}
                          </span>
                        )}
                        {collapsed && badgeCount > 0 && (
                          <span className="absolute right-2 top-2 size-2 rounded-full bg-terracotta" />
                        )}
                        {active && !collapsed && badgeCount === 0 && (
                          <span className="ml-auto size-1.5 rounded-full bg-deep-teal" />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t p-3">
          <Link
            href="/"
            target="_blank"
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-charcoal/70 hover:bg-mist hover:text-ink ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>View website</span>}
          </Link>
        </div>
      </aside>

      <div className={`min-h-screen transition-[padding] duration-200 ${collapsed ? "lg:pl-[76px]" : "lg:pl-64"}`}>
        <header className="admin-topbar sticky top-0 z-30 flex h-[76px] items-center justify-between gap-4 border-b px-4 sm:px-6 xl:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-charcoal/75 hover:bg-mist lg:hidden"
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium uppercase tracking-[0.14em] text-charcoal/55">
                UtuCrest / Admin / <span className="text-charcoal/80">{currentPage}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="admin-search-button hidden h-10 items-center gap-3 rounded-lg border px-3 text-sm text-charcoal/65 transition hover:text-ink sm:flex"
              aria-label="Search candidates, jobs, employers, and pages"
            >
              <Search className="size-4" aria-hidden="true" />
              <span>Search candidates, jobs, clients...</span>
              <kbd className="ml-2 rounded border px-1.5 py-0.5 text-[10px] font-medium">⌘ K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="rounded-lg p-2.5 text-charcoal/70 hover:bg-mist sm:hidden"
              aria-label="Global search"
            >
              <Search className="size-[18px]" />
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                className="relative rounded-lg p-2.5 text-charcoal/70 transition hover:bg-mist hover:text-ink"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
              >
                <Bell className="size-[18px]" aria-hidden="true" />
                {totalAlertCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-terracotta text-[9px] font-bold text-white">
                    {totalAlertCount > 9 ? "9+" : totalAlertCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Close notifications"
                    onClick={() => setNotificationsOpen(false)}
                    className="fixed inset-0 z-40 cursor-default"
                  />
                  <div className="admin-popover absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-xl border shadow-xl">
                    <div className="flex items-center justify-between border-b px-4 py-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-ink">
                        Notifications
                      </p>
                      <span className="text-[11px] text-charcoal/60">
                        {totalAlertCount} pending
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 border-b bg-mist/40 p-2.5 text-xs">
                      <Link
                        href="/dashboard/candidates?status=registered"
                        onClick={() => setNotificationsOpen(false)}
                        className="rounded-lg bg-white px-2.5 py-2 hover:bg-mist"
                      >
                        <p className="font-semibold text-ink tabular-nums">
                          {notifications?.unreviewedCandidatesCount ?? 0}
                        </p>
                        <p className="text-[11px] text-charcoal/65">New candidates</p>
                      </Link>
                      <Link
                        href="/dashboard/schedule"
                        onClick={() => setNotificationsOpen(false)}
                        className="rounded-lg bg-white px-2.5 py-2 hover:bg-mist"
                      >
                        <p className="font-semibold text-ink tabular-nums">
                          {notifications?.todayInterviewsCount ?? 0}
                        </p>
                        <p className="text-[11px] text-charcoal/65">Interviews today</p>
                      </Link>
                    </div>
                    {(notifications?.openGrievancesCount ?? 0) > 0 && (
                      <Link
                        href="/dashboard/training"
                        onClick={() => setNotificationsOpen(false)}
                        className="flex items-center gap-2 border-b bg-terracotta/10 px-4 py-2.5 text-xs font-medium text-terracotta"
                      >
                        <AlertTriangle className="size-4 shrink-0" />
                        {notifications?.openGrievancesCount} active welfare grievance flag(s)
                      </Link>
                    )}
                    <ul className="max-h-64 divide-y divide-border overflow-y-auto">
                      {notifications?.items.length ? (
                        notifications.items.map((item) => (
                          <li key={item.id}>
                            <Link
                              href={item.href}
                              onClick={() => setNotificationsOpen(false)}
                              className="block px-4 py-2.5 hover:bg-mist/50"
                            >
                              <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                              <p className="mt-0.5 truncate text-xs text-charcoal/65">{item.subtitle}</p>
                              <p className="mt-1 text-[10px] text-charcoal/50">
                                {formatDateKE(item.createdAt)}
                              </p>
                            </Link>
                          </li>
                        ))
                      ) : (
                        <li className="px-4 py-6 text-center text-xs text-charcoal/60">
                          All caught up! No pending notifications.
                        </li>
                      )}
                    </ul>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDarkMode((value) => !value)}
              className="rounded-lg p-2.5 text-charcoal/70 transition hover:bg-mist hover:text-ink"
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={darkMode ? "Light mode" : "Dark mode"}
            >
              {darkMode ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
            </button>
            <div className="mx-1 hidden h-8 w-px bg-border sm:block" />
            <div className="hidden max-w-48 text-right md:block">
              <p className="truncate text-xs font-semibold text-ink">{email}</p>
              <p className="mt-0.5 text-[11px] text-charcoal/55">Administrator</p>
            </div>
            <details className="group relative">
              <summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg p-1.5 hover:bg-mist">
                <span className="flex size-9 items-center justify-center rounded-full bg-deep-teal/10 text-xs font-bold uppercase text-deep-teal">
                  {email.slice(0, 1) || "A"}
                </span>
                <ChevronDown className="hidden size-3.5 text-charcoal/60 sm:block" />
                <span className="sr-only">Open account menu</span>
              </summary>
              <div className="admin-popover absolute right-0 top-12 z-50 w-64 rounded-xl border p-3 shadow-xl">
                <p className="truncate px-2 py-1 text-xs font-medium text-ink">{email}</p>
                <p className="px-2 pb-2 text-[11px] text-charcoal/60">NEA-Accredited Recruiter Admin</p>
                <div className="border-t pt-2 space-y-1">
                  <Link
                    href="/dashboard/settings"
                    className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-ink hover:bg-mist"
                  >
                    <Settings className="size-4 text-charcoal/65" aria-hidden="true" />
                    Settings & Email Templates
                  </Link>
                  <Link
                    href="/login/reset-password"
                    className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-ink hover:bg-mist"
                  >
                    <UserRound className="size-4 text-charcoal/65" aria-hidden="true" />
                    Change Password
                  </Link>
                  <form action={logout}>
                    <button className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-medium text-terracotta hover:bg-mist">
                      <LogOut className="size-4" aria-hidden="true" />
                      Sign out
                    </button>
                  </form>
                </div>
              </div>
            </details>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1680px] px-4 py-6 sm:px-6 lg:px-8 xl:px-10 xl:py-8">
          {children}
        </main>
      </div>

      {commandOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-start justify-center bg-ink/45 px-4 pt-[12vh] backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCommandOpen(false);
          }}
        >
          <section
            className="admin-popover w-full max-w-2xl overflow-hidden rounded-2xl border shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="Global dashboard search"
          >
            <div className="flex items-center gap-3 border-b px-4">
              <Search className="size-4 text-charcoal/50" aria-hidden="true" />
              <input
                ref={commandInput}
                value={search}
                onChange={(event) => {
                  const val = event.target.value;
                  setSearch(val);
                  if (val.trim().length < 2) {
                    setSearchResults({ candidates: [], jobs: [], employers: [] });
                    setIsSearching(false);
                  }
                }}
                placeholder="Search candidates, jobs, employers, or jump to a page..."
                className="h-14 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-charcoal/45"
              />
              {isSearching && (
                <span className="text-[11px] text-charcoal/55">Searching...</span>
              )}
              <kbd className="rounded border px-1.5 py-0.5 text-[10px] text-charcoal/60">ESC</kbd>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
              {searchResults.candidates.length > 0 && (
                <div>
                  <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-charcoal/50">
                    Candidates
                  </p>
                  {searchResults.candidates.map((cand) => (
                    <Link
                      key={cand.id}
                      href={`/dashboard/candidates/${cand.id}`}
                      onClick={() => {
                        setCommandOpen(false);
                        setSearch("");
                      }}
                      className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm text-ink hover:bg-mist"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <UserRound className="size-4 shrink-0 text-deep-teal" />
                        <span className="truncate font-medium">
                          {cand.first_name} {cand.last_name}
                        </span>
                        <span className="truncate text-xs text-charcoal/60">
                          {cand.current_title || cand.email}
                        </span>
                      </span>
                      <span className="rounded-full bg-mist px-2 py-0.5 text-[11px] capitalize text-charcoal/75">
                        {cand.status}
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              {searchResults.jobs.length > 0 && (
                <div>
                  <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-charcoal/50">
                    Jobs
                  </p>
                  {searchResults.jobs.map((job) => (
                    <Link
                      key={job.id}
                      href={`/dashboard/jobs/${job.id}`}
                      onClick={() => {
                        setCommandOpen(false);
                        setSearch("");
                      }}
                      className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm text-ink hover:bg-mist"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <BriefcaseBusiness className="size-4 shrink-0 text-deep-teal" />
                        <span className="truncate font-medium">{job.title}</span>
                        <span className="truncate text-xs text-charcoal/60">
                          {job.employer} · {job.location}
                        </span>
                      </span>
                      <span className="rounded-full bg-mist px-2 py-0.5 text-[11px] capitalize text-charcoal/75">
                        {job.status}
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              {searchResults.employers.length > 0 && (
                <div>
                  <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-charcoal/50">
                    Employers & Clients
                  </p>
                  {searchResults.employers.map((emp) => (
                    <Link
                      key={emp.id}
                      href={`/dashboard/employers?highlight=${emp.id}`}
                      onClick={() => {
                        setCommandOpen(false);
                        setSearch("");
                      }}
                      className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm text-ink hover:bg-mist"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Building2 className="size-4 shrink-0 text-deep-teal" />
                        <span className="truncate font-medium">{emp.name}</span>
                        <span className="truncate text-xs text-charcoal/60">
                          {emp.sector || emp.corridor}
                        </span>
                      </span>
                      <span className="rounded-full bg-mist px-2 py-0.5 text-[11px] capitalize text-charcoal/75">
                        {emp.corridor}
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              <div>
                <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-charcoal/50">
                  Pages
                </p>
                {commandItems.length ? (
                  commandItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => {
                          setCommandOpen(false);
                          setSearch("");
                        }}
                        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-ink hover:bg-mist"
                      >
                        <Icon className="size-4 text-charcoal/65" aria-hidden="true" />
                        {item.label}
                        <Command className="ml-auto size-3.5 text-charcoal/40" aria-hidden="true" />
                      </Link>
                    );
                  })
                ) : (
                  !searchResults.candidates.length &&
                  !searchResults.jobs.length &&
                  !searchResults.employers.length && (
                    <p className="px-3 py-5 text-sm text-charcoal/65">
                      No matching candidates, jobs, employers, or pages found.
                    </p>
                  )
                )}
              </div>
            </div>
          </section>
          <button
            type="button"
            className="sr-only"
            onClick={() => setCommandOpen(false)}
            aria-label="Close search"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}
