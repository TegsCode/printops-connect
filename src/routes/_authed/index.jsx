import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Plus, UserPlus, Banknote, ReceiptText, ArrowUpRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { buildBalances, cashPosition } from "@/lib/accounting";
import { buildGraph } from "@/lib/clientGraph";
import { naira, compactNaira, shortDate } from "@/lib/format";
import StatCard from "@/components/dashboard/StatCard";
import StatusPill from "@/components/StatusPill";
import StaffDashboard from "@/components/dashboard/StaffDashboard";
import ApprovalsPanel from "@/components/dashboard/ApprovalsPanel";
import { useAuth } from "@/lib/AuthContext";
import { isAdmin } from "@/lib/permissions";
import CustomerConstellation from "@/components/crm/CustomerConstellation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authed/")({
  head: () => ({ meta: [{ title: "Dashboard — PressLedger" }] }),
  component: Dashboard,
});

function QuickAction({ to, label, icon: Icon, primary = false }) {
  if (primary) {
    return (
      <Link
        to={to}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-accent bg-accent px-4 text-[13.5px] font-bold text-accent-foreground transition-colors hover:bg-accent/90"
      >
        <Icon className="h-4 w-4" strokeWidth={2.2} />
        {label}
      </Link>
    );
  }
  return (
    <Link
      to={to}
      className="flex h-[62px] flex-col items-center justify-center gap-1.5 rounded-xl border border-ink bg-card px-2 text-[11.5px] font-bold text-foreground transition-colors hover:border-ink-soft hover:bg-secondary"
    >
      <Icon className="h-[17px] w-[17px]" strokeWidth={2} />
      <span className="leading-none">{label}</span>
    </Link>
  );
}

function Dashboard() {
  const { user, isLoadingAuth } = useAuth();
  if (isLoadingAuth) {
    return <div className="px-6 py-16 text-center text-[13px] text-muted-foreground">Loading…</div>;
  }
  return isAdmin(user) ? <AdminDashboard /> : <StaffDashboard />;
}

function AdminDashboard() {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;

  const { data: jobs = [] } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => filterAll(base44.entities.Job, {}, 400),
  });
  const { data: payments = [] } = useQuery({
    queryKey: ["payments"],
    queryFn: () => filterAll(base44.entities.Payment, {}, 400),
  });
  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: () => filterAll(base44.entities.Client, {}, 400),
  });
  const { data: parties = [] } = useQuery({
    queryKey: ["parties"],
    queryFn: () => filterAll(base44.entities.Party, {}, 200),
  });
  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: () => filterAll(base44.entities.Account, {}, 100),
  });
  const { data: entries = [] } = useQuery({
    queryKey: ["journal"],
    queryFn: () => filterAll(base44.entities.JournalEntry, {}, 400),
  });

  const active = jobs.filter((j) => !["delivered", "cancelled"].includes(j.status));
  const inProduction = jobs.filter((j) => j.status === "in_production");
  const awaiting = jobs.filter((j) => j.status === "awaiting_approval");
  const overdue = active.filter((j) => j.due_date && j.due_date < today);
  const receivedThisMonth = payments
    .filter((p) => p.date_received >= monthStart)
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const receivable = jobs.reduce((s, j) => s + Number(j.balance || 0), 0);
  const payable = parties.reduce((s, p) => s + Number(p.outstanding || 0), 0);
  const cash = cashPosition(buildBalances(accounts, entries)).reduce((s, c) => s + Number(c.balance || 0), 0);

  const recent = [...jobs].sort((a, b) => String(b.job_number).localeCompare(String(a.job_number))).slice(0, 6);

  const pipeline = useMemo(() => {
    const map = new Map();
    active.forEach((j) => {
      const key = j.current_stage || "Received";
      map.set(key, (map.get(key) || 0) + 1);
    });
    return [...map.entries()]
      .map(([stage, count]) => ({ stage, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7);
  }, [active]);

  const graph = useMemo(() => buildGraph(clients, 0.42), [clients]);
  const owed = [...clients]
    .filter((c) => Number(c.outstanding || 0) > 0)
    .sort((a, b) => b.outstanding - a.outstanding)
    .slice(0, 4);
  const maxPipeline = Math.max(1, ...pipeline.map((p) => p.count));

  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <p className="label-eyebrow">
        {new Date().toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" })}
      </p>
      <h1
        data-tour="dash-head"
        className="mt-1 font-heading text-[24px] font-semibold leading-tight tracking-[-0.015em] text-foreground sm:text-[27px]"
      >
        The shop floor, at a glance
      </h1>
      <p className="mt-2 max-w-lg text-[13.5px] leading-relaxed text-muted-foreground">
        Jobs, production and money in one place, for the team only.
      </p>

      <div data-tour="dash-quick" className="mt-6 space-y-2">
        <QuickAction to="/jobs/new" label="New job" icon={Plus} primary />
        <div className="grid grid-cols-3 gap-2">
          <QuickAction to="/clients/new" label="New client" icon={UserPlus} />
          <QuickAction to="/accounting/payments" label="Payment" icon={Banknote} />
          <QuickAction to="/accounting/expenses" label="Expense" icon={ReceiptText} />
        </div>
      </div>

      <div data-tour="dash-stats" className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Active jobs"
          value={active.length}
          hint={`${jobs.length} on file`}
          tone="info"
          to="/jobs"
          search={{ view: "active" }}
        />
        <StatCard
          label="In production"
          value={inProduction.length}
          hint="Being worked on now"
          tone="accent"
          to="/production"
        />
        <StatCard
          label="Awaiting approval"
          value={awaiting.length}
          hint="Client proof sign-off"
          tone="warning"
          accent={awaiting.length > 0}
          to="/jobs"
          search={{ view: "approval" }}
        />
        <StatCard
          label="Overdue"
          value={overdue.length}
          hint="Past the promised date"
          tone="destructive"
          to="/jobs"
          search={{ view: "overdue" }}
        />
      </div>

      <ApprovalsPanel />

      <section
        data-tour="dash-month"
        className="mt-6 overflow-hidden rounded-block border border-panel bg-panel text-panel-foreground"
      >
        <div className="px-5 pt-4">
          <h2 className="font-display text-[19px] font-semibold leading-tight text-panel-foreground">This month</h2>
        </div>
        <dl className="mt-3 grid grid-cols-2 divide-panel-foreground/15 sm:grid-cols-4 sm:divide-x">
          <div className="px-5 py-4">
            <dt className="text-[10px] font-bold uppercase tracking-[0.13em] text-panel-foreground/55">Received</dt>
            <dd className="mt-2 font-display text-[18px] font-semibold leading-none text-panel-foreground sm:text-[23px]">{naira(receivedThisMonth)}</dd>
          </div>
          <div className="px-5 py-4">
            <dt className="text-[10px] font-bold uppercase tracking-[0.13em] text-panel-foreground/55">Receivables</dt>
            <dd className="mt-2 font-display text-[18px] font-semibold leading-none text-panel-foreground sm:text-[23px]">{naira(receivable)}</dd>
          </div>
          <div className="px-5 py-4">
            <dt className="text-[10px] font-bold uppercase tracking-[0.13em] text-panel-foreground/55">Owed to vendors</dt>
            <dd className="mt-2 font-display text-[18px] font-semibold leading-none text-panel-foreground sm:text-[23px]">{naira(payable)}</dd>
          </div>
          <div className="px-5 py-4">
            <dt className="text-[10px] font-bold uppercase tracking-[0.13em] text-panel-foreground/55">Cash &amp; bank</dt>
            <dd className="mt-2 font-display text-[18px] font-semibold leading-none text-panel-foreground sm:text-[23px]">{naira(cash)}</dd>
          </div>
        </dl>
      </section>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <section data-tour="dash-recent" className="card-block">
          <div className="flex items-center justify-between border-b border-ink px-5 py-4">
            <div>
              <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Recent jobs</h2>
              <p className="text-[11.5px] text-muted-foreground">Latest work booked into the shop</p>
            </div>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-foreground/70 hover:text-foreground"
            >
              All jobs <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {/* Phones get a card per job; the table returns from sm upwards. */}
          <div className="sm:hidden">
            {recent.length === 0 && (
              <div className="px-4 py-10 text-center">
                <p className="text-[13px] text-muted-foreground">No jobs yet.</p>
                <Link to="/jobs/new" className="mt-2 inline-block text-[12.5px] font-medium text-accent">
                  Book the first job
                </Link>
              </div>
            )}
            <div className="divide-y divide-ink/60">
              {recent.map((j) => (
                <Link
                  key={j.id}
                  to="/jobs/$jobId"
                  params={{ jobId: j.id }}
                  className="block px-4 py-3 active:bg-secondary/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[10.5px] text-muted-foreground">{j.job_number}</p>
                      <p className="truncate text-[13.5px] font-medium text-foreground">{j.client_name}</p>
                      <p className="truncate text-[11.5px] text-muted-foreground">
                        {j.product} · {Number(j.quantity || 0).toLocaleString("en-NG")}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-[12px] text-foreground">
                        {Number(j.balance) > 0 ? naira(j.balance) : "Settled"}
                      </p>
                      <p className="text-[10.5px] text-muted-foreground">of {naira(j.total_value)}</p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <StatusPill status={j.status} />
                    <span className="truncate text-[10.5px] text-muted-foreground">{j.current_stage || "—"}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="hidden sm:block">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-5 text-[10px] uppercase tracking-[0.12em]">Job</TableHead>
                <TableHead className="text-[10px] uppercase tracking-[0.12em]">Client</TableHead>
                <TableHead className="text-[10px] uppercase tracking-[0.12em]">Stage</TableHead>
                <TableHead className="text-right text-[10px] uppercase tracking-[0.12em]">Value</TableHead>
                <TableHead className="pr-5 text-right text-[10px] uppercase tracking-[0.12em]">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-center">
                    <p className="text-[13px] text-muted-foreground">No jobs yet.</p>
                    <Link to="/jobs/new" className="mt-2 inline-block text-[12.5px] font-medium text-accent">
                      Book the first job
                    </Link>
                  </TableCell>
                </TableRow>
              )}
              {recent.map((j) => (
                <TableRow key={j.id}>
                  <TableCell className="pl-5">
                    <Link
                      to="/jobs/$jobId"
                      params={{ jobId: j.id }}
                      className="font-mono text-[11.5px] hover:text-accent"
                    >
                      {j.job_number}
                    </Link>
                    <p className="text-[10px] text-muted-foreground">{shortDate(j.date_received)}</p>
                  </TableCell>
                  <TableCell>
                    <p className="text-[13px] font-medium text-foreground">{j.client_name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {j.product} · {Number(j.quantity || 0).toLocaleString("en-NG")}
                    </p>
                  </TableCell>
                  <TableCell>
                    <StatusPill status={j.status} />
                    <p className="mt-1 text-[10.5px] text-muted-foreground">{j.current_stage || "—"}</p>
                  </TableCell>
                  <TableCell className="text-right font-mono text-[11.5px]">{naira(j.total_value)}</TableCell>
                  <TableCell className="pr-5 text-right font-mono text-[11.5px]">
                    <span className={Number(j.balance) > 0 ? "text-accent" : "text-muted-foreground"}>
                      {Number(j.balance) > 0 ? naira(j.balance) : "Settled"}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        </section>

        <section data-tour="dash-web" className="overflow-hidden card-block">
          <div className="flex items-start justify-between px-5 py-4">
            <div>
              <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Customer web</h2>
              <p className="text-[11.5px] text-muted-foreground">Accounts linked by shared signals</p>
            </div>
            <Link
              to="/clients/web"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-foreground/70 hover:text-foreground"
            >
              Open <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="px-3 pb-3">
            <CustomerConstellation nodes={graph.nodes} links={graph.links} height={252} compact />
          </div>
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <section data-tour="dash-pipeline" className="card-block px-5 py-4">
          <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Production pipeline</h2>
          <p className="text-[11.5px] text-muted-foreground">
            {inProduction.length} in production · {awaiting.length} awaiting approval · {overdue.length} overdue
          </p>
          {/* Phones: one row per stage, so every stage name fits on the screen
              without the card pushing the page sideways. */}
          <ul className="mt-4 space-y-2.5 sm:hidden">
            {pipeline.map((p) => (
              <li key={p.stage} className="flex items-center gap-3">
                <span className="w-[86px] shrink-0 truncate text-[11.5px] font-medium text-foreground">{p.stage}</span>
                <span className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary">
                  <span
                    className="block h-full rounded-full bg-accent"
                    style={{ width: `${Math.max(6, (p.count / maxPipeline) * 100)}%` }}
                  />
                </span>
                <span className="w-6 shrink-0 text-right font-mono text-[12px] text-foreground">{p.count}</span>
              </li>
            ))}
            {pipeline.length === 0 && <li className="text-[12px] text-muted-foreground">Nothing in production yet.</li>}
          </ul>

          <div className="mt-4 hidden items-end gap-1.5 sm:flex">
            {pipeline.map((p) => (
              <div key={p.stage} className="min-w-0 flex-1 text-center">
                <div
                  className="mx-auto w-full rounded-t-md bg-accent"
                  style={{ height: 10 + (p.count / maxPipeline) * 64 }}
                />
                <p className="mt-2 font-mono text-[11px] text-foreground">{p.count}</p>
                <p className="truncate text-[9.5px] uppercase tracking-[0.08em] text-muted-foreground">{p.stage}</p>
              </div>
            ))}
            {pipeline.length === 0 && <p className="text-[12px] text-muted-foreground">Nothing in production yet.</p>}
          </div>
        </section>

        <section data-tour="dash-owed" className="card-block">
          <div className="flex items-center justify-between border-b border-ink px-5 py-4">
            <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Money owed to you</h2>
            <span className="font-mono text-[11px] text-accent">{compactNaira(receivable)}</span>
          </div>
          <ul className="divide-y divide-ink/70">
            {owed.length === 0 && (
              <li className="px-5 py-8 text-center text-[12.5px] text-muted-foreground">Nothing outstanding.</li>
            )}
            {owed.map((c) => (
              <li key={c.id} className="flex items-center justify-between px-5 py-3">
                <div className="min-w-0">
                  <Link
                    to="/clients/$clientId"
                    params={{ clientId: c.id }}
                    className="block truncate text-[13px] font-medium text-foreground hover:text-accent"
                  >
                    {c.business_name || c.name}
                  </Link>
                  <p className="text-[11px] text-muted-foreground">Last activity {shortDate(c.last_activity)}</p>
                </div>
                <span className="font-mono text-[12px] text-foreground">{naira(c.outstanding)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}