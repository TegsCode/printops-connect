import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { MoreHorizontal, Plus, Search, Target, Users, Waypoints } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import PageHeader from "@/components/PageHeader";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initials, naira } from "@/lib/format";
import { similarGroups } from "@/lib/clientGraph";
import { useAuth } from "@/lib/AuthContext";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/clients/")({
  head: () => ({ meta: [{ title: "Clients — PressLedger" }] }),
  component: ClientsPage,
});

function ClientsPage() {
  const { user } = useAuth();
  const [term, setTerm] = useState("");
  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["clients"],
    queryFn: () => filterAll(base44.entities.Client, {}, 400),
  });
  const { data: processes = [] } = useQuery({
    queryKey: ["client-pipelines"],
    queryFn: () => filterAll(base44.entities.Opportunity, {}, 400),
  });
  const processByClient = useMemo(() => {
    const map = {};
    processes.forEach((item) => {
      if (item.client_id && !map[item.client_id]) map[item.client_id] = item;
    });
    return map;
  }, [processes]);
  const duplicateSets = useMemo(() => similarGroups(clients).length, [clients]);

  const visible = useMemo(() => {
    const q = term.trim().toLowerCase();
    return clients
      .filter((c) =>
        q
          ? `${c.business_name} ${c.name} ${c.phone} ${c.email} ${(c.tags || []).join(" ")}`
              .toLowerCase()
              .includes(q)
          : true,
      )
      .sort((a, b) => Number(b.outstanding || 0) - Number(a.outstanding || 0));
  }, [clients, term]);

  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Clients"
        lead="One profile per customer, with every job, payment and note in one place."
        action={
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Link
              to="/clients/new"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-primary bg-primary px-3.5 text-[13px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:h-9 sm:text-[12.5px]"
            >
              <Plus className="h-4 w-4" /> New client
            </Link>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-ink bg-card px-4 text-[13px] font-bold text-foreground transition-colors hover:border-ink-soft hover:bg-secondary sm:h-9 sm:text-[12.5px]"
                >
                  <MoreHorizontal className="h-4 w-4" /> More
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[228px]">
                <DropdownMenuItem asChild className="py-2.5 text-[13px]">
                  <Link to="/clients/mentions">
                    <Users className="mr-2 h-4 w-4" /> Merge profiles
                    {duplicateSets > 0 ? ` · ${duplicateSets}` : ""}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="py-2.5 text-[13px]">
                  <Link to="/clients/web">
                    <Waypoints className="mr-2 h-4 w-4" /> Customer web
                  </Link>
                </DropdownMenuItem>
                {can(user, "settings") && (
                  <DropdownMenuItem asChild className="py-2.5 text-[13px]">
                    <Link to="/leads/setup">
                      <Target className="mr-2 h-4 w-4" /> Pipelines
                    </Link>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      />

      <div data-tour="clients-search" className="mt-6 flex items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search name, phone, email or tag"
            className="h-10 pl-9"
          />
        </div>
        <p className="hidden text-[11.5px] text-muted-foreground sm:block">
          {visible.length} of {clients.length} accounts
        </p>
      </div>

      <div data-tour="clients-grid" className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((c) => (
          <Link
            key={c.id}
            to="/clients/$clientId"
            params={{ clientId: c.id }}
            className="group card-block press-block p-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-[13px] font-semibold text-foreground">
                {initials(c.business_name || c.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold text-foreground">{c.business_name || c.name}</p>
                <p className="truncate text-[11.5px] text-muted-foreground">{c.phone || c.email || "No contact yet"}</p>
                {processByClient[c.id] && (
                  <span className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-accent">
                    <Target className="h-2.5 w-2.5 shrink-0" />
                    <span className="truncate">{processByClient[c.id].stage}</span>
                  </span>
                )}
                {(c.tags || []).length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {c.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-secondary px-1.5 py-[1px] text-[9.5px] font-medium text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <span
                className={cn(
                  "rounded-md border border-ink px-2 py-[1px] text-[9px] font-semibold uppercase tracking-wide",
                  c.client_type === "individual" ? "bg-secondary text-foreground" : "bg-accent/15 text-accent",
                )}
              >
                {c.client_type === "individual" ? "Individual" : "Business"}
              </span>
              {c.status === "archived" && (
                <span className="rounded-md border border-ink bg-secondary px-2 py-[1px] text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Archived
                </span>
              )}
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-1 border-t border-ink/15 pt-3 text-center">
              <div>
                <dt className="text-[9px] uppercase tracking-[0.1em] text-muted-foreground">Jobs</dt>
                <dd className="font-mono text-[12px] text-foreground">{c.job_count || 0}</dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.1em] text-muted-foreground">Received</dt>
                <dd className="font-mono text-[12px] text-foreground">{naira(c.total_paid)}</dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.1em] text-muted-foreground">Owed</dt>
                <dd className={cn("font-mono text-[12px]", Number(c.outstanding) ? "text-accent" : "text-muted-foreground")}>
                  {naira(c.outstanding)}
                </dd>
              </div>
            </dl>
          </Link>
        ))}
        {!isLoading && visible.length === 0 && (
          <div className="col-span-full rounded-block border border-dashed border-ink/40 bg-card/50 py-14 text-center">
            <p className="text-[13px] text-muted-foreground">No customers here yet.</p>
            <Link to="/clients/new" className="mt-2 inline-block text-[12.5px] font-medium text-accent">
              Add the first client
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}