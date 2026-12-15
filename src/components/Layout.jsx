import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Briefcase,
  ListChecks,
  FolderKanban,
  ShieldCheck,
  Factory,
  Users,
  UserSearch,
  Waypoints,
  Inbox,
  Wallet,
  Truck,
  BarChart3,
  ClipboardList,
  Sparkles,
  Settings as SettingsIcon,
  Menu,
  Plus,
  LogOut,
  BookOpen,
  PanelLeft,
  PanelLeftClose,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/lib/AuthContext";
import { can, isPermanentAdmin } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import ThemeToggle from "@/components/ThemeToggle";
import MobileQuickCreate from "@/components/MobileQuickCreate";
import RecordPaymentDialog from "@/components/accounting/RecordPaymentDialog";
import RecordExpenseDialog from "@/components/accounting/RecordExpenseDialog";

const NAV = [
  {
    label: "Overview",
    items: [{ to: "/", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Work",
    items: [
      { to: "/jobs", label: "Jobs", icon: Briefcase },
      { to: "/tasks", label: "My tasks", icon: ListChecks },
      { to: "/projects", label: "Projects", icon: FolderKanban },
      { to: "/production", label: "Production", icon: Factory },
      { to: "/approvals", label: "Approvals", icon: ShieldCheck, grant: "approvals.review" },
    ],
  },
  {
    label: "Relationships",
    items: [
      { to: "/leads", label: "Leads", icon: UserSearch },
      { to: "/clients", label: "Clients", icon: Users },
      { to: "/relay", label: "Relay", icon: Inbox },
      { to: "/clients/web", label: "Customer web", icon: Waypoints },
    ],
  },
  {
    label: "Money",
    items: [
      { to: "/accounting", label: "Accounting", icon: Wallet, grant: "accounting" },
      { to: "/parties", label: "Vendors & suppliers", icon: Truck, grant: "vendors" },
    ],
  },
  {
    label: "Insight",
    items: [
      { to: "/reports", label: "Reports", icon: BarChart3, grant: "reports" },
      { to: "/future-plans", label: "Future plans", icon: ClipboardList, permanentAdmin: true },
      { to: "/assistant", label: "Assistant", icon: Sparkles, grant: "assistant" },
    ],
  },
];

// On a phone the rail is out of reach, so the four places the shop uses all
// day sit at the bottom of the screen, with everything else behind More.
const MOBILE_NAV = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/jobs", label: "Jobs", icon: Briefcase },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
  { to: "/leads", label: "Leads", icon: UserSearch },
  { to: "/clients", label: "Clients", icon: Users },
];

function MobileNav({ onMore }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav
      data-tour="mnav"
      className="fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-ink bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      {MOBILE_NAV.map((item) => {
        const Icon = item.icon;
        const active =
          item.to === "/" ? pathname === "/" : pathname === item.to || pathname.startsWith(`${item.to}/`);
        return (
          <Link
            key={item.to}
            to={item.to}
            className={cn(
              "relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 py-2 transition-colors",
              active ? "text-accent" : "text-muted-foreground",
            )}
          >
            {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" />}
            <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.3 : 1.9} />
            <span className="text-[10px] font-semibold tracking-[0.01em] min-[380px]:text-[10.5px]">{item.label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onMore}
        className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 py-2 text-muted-foreground"
        aria-label="More sections"
      >
        <Menu className="h-[19px] w-[19px]" strokeWidth={1.9} />
        <span className="text-[10px] font-semibold tracking-[0.01em] min-[380px]:text-[10.5px]">More</span>
      </button>
    </nav>
  );
}

function NavRow({ item, onNavigate }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active =
    item.to === "/" ? pathname === "/" : pathname === item.to || pathname.startsWith(`${item.to}/`);
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      data-tour={item.to}
      onClick={onNavigate}
      className={cn(
        "group flex min-h-[44px] items-center gap-2.5 rounded-md border px-2.5 py-2 text-[13.5px] font-medium transition-colors duration-150",
        active
          ? "border-transparent bg-secondary text-foreground"
          : "border-transparent text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
      )}
    >
      <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.2 : 1.9} />
      <span className="truncate">{item.label}</span>
      {active ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" /> : null}
    </Link>
  );
}

function NavBody({ onNavigate }) {
  const { user } = useAuth();
  const groups = NAV.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        (!item.grant || can(user, item.grant)) &&
        (!item.permanentAdmin || isPermanentAdmin(user)),
    ),
  })).filter((group) => group.items.length > 0);

  return (
    <nav data-tour="nav" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="label-eyebrow px-2 pb-2">{group.label}</p>
          <div className="space-y-1">
            {group.items.map((item) => (
              <NavRow key={item.to} item={item} onNavigate={onNavigate} />
            ))}
          </div>
        </div>
      ))}
      <div>
        <p className="label-eyebrow px-2 pb-2">System</p>
        <NavRow item={{ to: "/onboarding", label: "Onboarding", icon: BookOpen }} onNavigate={onNavigate} />
        {can(user, "settings") && (
          <NavRow item={{ to: "/settings", label: "Settings", icon: SettingsIcon }} onNavigate={onNavigate} />
        )}
      </div>
    </nav>
  );
}

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2.5 px-1">
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary font-heading text-[15px] font-semibold text-primary-foreground">
        P
      </span>
      <span className="leading-tight">
        <span className="block font-heading text-[15px] font-semibold tracking-[-0.01em] text-foreground">PressLedger</span>
        <span className="block text-[9.5px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Job &amp; Accounting
        </span>
      </span>
    </Link>
  );
}

function UserCard() {
  const { user, logout } = useAuth();
  return (
    <div className="border-t border-ink p-3">
      <div className="flex items-center gap-2.5 rounded-md px-1 py-1.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-semibold text-foreground">
          {initials(user?.full_name || user?.email || "PL")}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-medium text-foreground">{user?.full_name || "Team member"}</p>
          <p className="truncate text-[10.5px] capitalize text-muted-foreground">{user?.role || "staff"}</p>
        </div>
        <button
          type="button"
          onClick={() => logout()}
          className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          aria-label="Sign out"
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}

export default function Layout({ children }) {
  const [open, setOpen] = useState(false);
  // One tap on the header's + opens the four everyday actions.
  const [quickOpen, setQuickOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);
  // The money dialogs only load their lists once they have been opened.
  const [moneyReady, setMoneyReady] = useState(false);
  // The rail stays out of the way until the pointer reaches the left edge,
  // or until the toggle pins it open.
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const shown = pinned || hovered;

  const collapse = () => {
    setPinned(false);
    setHovered(false);
  };

  // A generous invisible edge: reaching anywhere near the left side is enough
  // to bring the rail out, without blocking clicks on the page itself.
  useEffect(() => {
    const EDGE = 56;
    const onMove = (event) => {
      if (event.clientX <= EDGE) setHovered(true);
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  // The live demo asks for the rail to be pinned while it points at the menu.
  useEffect(() => {
    const onRail = (event) => setPinned(Boolean(event.detail));
    window.addEventListener("pressledger:rail", onRail);
    return () => window.removeEventListener("pressledger:rail", onRail);
  }, []);

  return (
    <div className="min-h-screen bg-background">

      <aside
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-ink bg-card transition-transform duration-300 ease-out lg:flex",
          shown ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between gap-1 border-b border-ink px-4 pb-3 pt-4">
          <Brand />
          {/* One button, two modes: pinned open, or tucked away until the
              pointer reaches the left edge. */}
          <button
            type="button"
            onClick={() => (pinned ? collapse() : setPinned(true))}
            aria-label={pinned ? "Auto-hide navigation" : "Keep navigation open"}
            aria-pressed={pinned}
            title={pinned ? "Auto-hide the menu" : "Keep the menu open"}
            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            {pinned ? (
              <PanelLeftClose className="h-4 w-4" strokeWidth={2} />
            ) : (
              <PanelLeft className="h-4 w-4" strokeWidth={2} />
            )}
          </button>
        </div>
        <NavBody onNavigate={() => setHovered(false)} />
        <UserCard />
      </aside>

      {/* Pin the rail open when it is tucked away. */}
      <button
        type="button"
        onClick={() => setPinned(true)}
        data-tour="nav-handle"
        aria-label="Show navigation"
        className={cn(
          "fixed left-0 top-1/2 z-40 hidden -translate-y-1/2 items-center rounded-r-md border border-l-0 border-ink bg-card px-1.5 py-3 text-muted-foreground transition-opacity duration-200 hover:text-foreground lg:flex",
          shown && "pointer-events-none opacity-0",
        )}
      >
        <PanelLeft className="h-4 w-4" strokeWidth={2} />
      </button>

      <ThemeToggle className="fixed right-4 top-4 z-40 hidden lg:inline-flex" />

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-ink bg-card px-4 py-2.5 lg:hidden">
        <Brand />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" strokeWidth={2} />
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-[280px] flex-col gap-0 p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <div className="border-b border-ink px-4 pb-3 pt-4">
                <Brand />
              </div>
              <NavBody onNavigate={() => setOpen(false)} />
              <UserCard />
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <MobileNav onMore={() => setOpen(true)} />

      {/* Thumb reach: the everyday create action floats just above the bottom
          nav, where a thumb rests, instead of at the top of the screen. */}
      <button
        type="button"
        onClick={() => setQuickOpen(true)}
        data-tour="fab"
        aria-label="Add a job, payment, expense or client"
        className="fixed bottom-[calc(76px+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full border border-accent bg-accent text-accent-foreground shadow-block-lg transition-transform active:scale-95 lg:hidden"
      >
        <Plus className="h-6 w-6" strokeWidth={2.4} />
      </button>

      {/* When the rail is pinned open it takes its own column, so the page
          never hides behind it. While it only slides out on hover, it floats
          over the page and the layout stays still. */}
      <main
        className={cn(
          "overflow-x-clip pb-[calc(96px+env(safe-area-inset-bottom))] transition-[padding] duration-300 ease-out lg:pb-0",
          pinned ? "lg:pl-[248px]" : "lg:pl-0",
        )}
      >
        {children}
      </main>

      <MobileQuickCreate
        open={quickOpen}
        onOpenChange={setQuickOpen}
        onPayment={() => {
          setMoneyReady(true);
          setPayOpen(true);
        }}
        onExpense={() => {
          setMoneyReady(true);
          setExpOpen(true);
        }}
      />
      {moneyReady && <RecordPaymentDialog open={payOpen} onOpenChange={setPayOpen} />}
      {moneyReady && <RecordExpenseDialog open={expOpen} onOpenChange={setExpOpen} />}
    </div>
  );
}