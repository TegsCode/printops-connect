import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, SlidersHorizontal, Target } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { listCrmConfig } from "@/lib/lead-fns";
import { useAuth } from "@/lib/AuthContext";
import { can } from "@/lib/permissions";
import PageHeader from "@/components/PageHeader";
import LeadCard from "@/components/leads/LeadCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { naira } from "@/lib/format";

export const Route = createFileRoute("/_authed/leads/")({
  head: () => ({ meta: [{ title: "Leads — PressLedger" }] }),
  component: LeadsPage,
});

const FILTERS = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "working", label: "Working" },
  { value: "qualified", label: "Qualified" },
  { value: "converted", label: "Converted" },
  { value: "lost", label: "Lost" },
  { value: "dormant", label: "Dormant" },
];

const OPEN = ["new", "working", "qualified"];

export default function LeadsPage() {
  const { user } = useAuth();
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState("all");
  const [pipelineFilter, setPipelineFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");

  const { data: leads = [], isLoading } = useQuery({
    queryKey: ["leads"],
    queryFn: () => filterAll(base44.entities.Lead, {}, 500),
  });
  const { data: config = { pipelines: [], sources: [] } } = useQuery({
    queryKey: ["crm-config"],
    queryFn: () => listCrmConfig(),
  });
  const { data: processes = [] } = useQuery({
    queryKey: ["lead-pipelines"],
    queryFn: () => filterAll(base44.entities.Opportunity, {}, 500),
  });

  const processByLead = useMemo(() => {
    const map = {};
    processes.forEach((item) => {
      if (item.lead_id && !map[item.lead_id]) map[item.lead_id] = item;
    });
    return map;
  }, [processes]);

  const pipelineName = (process) =>
    config.pipelines.find((pipeline) => pipeline.id === process?.pipeline_id)?.name ||
    process?.pipeline_name ||
    "";

  const pipelineById = useMemo(() => {
    const map = {};
    config.pipelines.forEach((pipeline) => {
      map[pipeline.id] = pipeline;
    });
    return map;
  }, [config.pipelines]);

  const stageOptions = useMemo(() => {
    const names = new Set();
    if (pipelineFilter !== "all" && pipelineFilter !== "none") {
      const selected = pipelineById[pipelineFilter];
      (selected?.stages || []).forEach((stage) => {
        if (stage.name) names.add(stage.name);
      });
      processes.forEach((process) => {
        if (
          process.stage &&
          (process.pipeline_id === pipelineFilter ||
            (selected && process.pipeline_name === selected.name))
        ) {
          names.add(process.stage);
        }
      });
    } else {
      config.pipelines.forEach((pipeline) => {
        (pipeline.stages || []).forEach((stage) => {
          if (stage.name) names.add(stage.name);
        });
      });
      processes.forEach((process) => {
        if (process.stage) names.add(process.stage);
      });
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [config.pipelines, pipelineById, pipelineFilter, processes]);

  const scoped = useMemo(
    () =>
      leads.filter((lead) => {
        const process = processByLead[lead.id];
        if (pipelineFilter === "none") return !process;
        if (pipelineFilter !== "all") {
          const selected = pipelineById[pipelineFilter];
          const inPipeline =
            process &&
            (process.pipeline_id === pipelineFilter ||
              (selected && process.pipeline_name === selected.name));
          if (!inPipeline) return false;
        }
        if (stageFilter !== "all" && process?.stage !== stageFilter) return false;
        return true;
      }),
    [leads, pipelineFilter, stageFilter, processByLead, pipelineById],
  );

  const changePipeline = (value) => {
    setPipelineFilter(value);
    if (value === "none") {
      setStageFilter("all");
      return;
    }
    if (value !== "all") {
      const selected = pipelineById[value];
      const stages = new Set((selected?.stages || []).map((stage) => stage.name));
      processes.forEach((process) => {
        if (
          process.stage &&
          (process.pipeline_id === value ||
            (selected && process.pipeline_name === selected.name))
        ) {
          stages.add(process.stage);
        }
      });
      if (stageFilter !== "all" && !stages.has(stageFilter)) setStageFilter("all");
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    const needle = term.trim().toLowerCase();
    return scoped.filter((lead) => {
      if (status !== "all" && lead.status !== status) return false;
      if (!needle) return true;
      return [
        lead.business_name,
        lead.name,
        lead.phone,
        lead.alt_phone,
        lead.email,
        lead.industry,
        lead.source_name,
        lead.campaign,
        lead.city,
        ...(lead.tags || []),
      ].some((value) => String(value || "").toLowerCase().includes(needle));
    });
  }, [scoped, term, status]);

  const open = leads.filter((lead) => OPEN.includes(lead.status));
  const overdue = open.filter((lead) => lead.next_action_date && lead.next_action_date < today);
  const openValue = open.reduce((sum, lead) => sum + Number(lead.estimated_value || 0), 0);

  const counts = useMemo(() => {
    const map = { all: scoped.length };
    FILTERS.forEach((filter) => {
      if (filter.value !== "all") map[filter.value] = scoped.filter((lead) => lead.status === filter.value).length;
    });
    return map;
  }, [scoped]);

  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        eyebrow="Relationships"
        title="Leads"
        lead="Every prospect, where they came from, who owns them and what happens next."
        action={
          <div className="flex w-full gap-2 sm:w-auto">
            {can(user, "settings") && (
              <Button asChild variant="outline" className="flex-1 sm:flex-none">
                <Link to="/leads/setup">
                  <SlidersHorizontal className="mr-2 h-4 w-4" /> Sources &amp; pipelines
                </Link>
              </Button>
            )}
            <Button asChild className="flex-1 sm:flex-none">
              <Link to="/leads/new">
                <Plus className="mr-2 h-4 w-4" /> New lead
              </Link>
            </Button>
          </div>
        }
      />

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <div className="card-block p-4">
          <p className="stat-label">Open leads</p>
          <p className="display-number mt-1.5 text-[21px] sm:text-[26px]">{open.length}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">{openValue ? naira(openValue) : "No value set"}</p>
        </div>
        <div className="card-block p-4">
          <p className="stat-label">New, not worked</p>
          <p className="display-number mt-1.5 text-[21px] sm:text-[26px]">
            {leads.filter((lead) => lead.status === "new").length}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">Waiting for a first contact</p>
        </div>
        <div className="col-span-2 rounded-block border border-ink bg-panel p-4 text-panel-foreground shadow-block lg:col-span-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-panel-foreground/50">Overdue</p>
          <p className="display-number mt-1.5 text-[21px] text-panel-foreground sm:text-[26px]">{overdue.length}</p>
          <p className="mt-1 text-[11px] text-panel-foreground/60">Next action date has passed</p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search name, phone, tag, campaign…"
            className="pl-9"
          />
        </div>
        <Select value={pipelineFilter} onValueChange={changePipeline}>
          <SelectTrigger className="w-full sm:w-[190px]">
            <SelectValue placeholder="All pipelines" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All pipelines</SelectItem>
            <SelectItem value="none">Not in a pipeline</SelectItem>
            {config.pipelines.map((pipeline) => (
              <SelectItem key={pipeline.id} value={pipeline.id}>
                {pipeline.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={stageFilter}
          onValueChange={setStageFilter}
          disabled={pipelineFilter === "none" || stageOptions.length === 0}
        >
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Any stage" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any stage</SelectItem>
            {stageOptions.map((stage) => (
              <SelectItem key={stage} value={stage}>
                {stage}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="-mx-5 mt-3 overflow-x-auto px-5 pb-1 sm:-mx-7 sm:px-7 lg:-mx-10 lg:px-10">
        <div className="flex gap-1.5">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatus(filter.value)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition-colors ${
                status === filter.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-ink bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {filter.label}
              <span className="ml-1.5 font-mono text-[10px] opacity-70">{counts[filter.value] || 0}</span>
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="mt-10 text-center text-[13px] text-muted-foreground">Loading leads…</p>
      ) : leads.length === 0 ? (
        <div className="card-block mt-6 px-6 py-14 text-center">
          <Target className="mx-auto h-7 w-7 text-muted-foreground/60" />
          <p className="mt-3 font-display text-[19px] text-foreground">No leads yet</p>
          <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] text-muted-foreground">
            Add the first prospect, or connect a Google Sheet and let new rows land here.
          </p>
          <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
            <Button asChild>
              <Link to="/leads/new">
                <Plus className="mr-2 h-4 w-4" /> New lead
              </Link>
            </Button>
            {can(user, "settings") && (
              <Button asChild variant="outline">
                <Link to="/leads/setup">Set up sources, pipelines and the sheet</Link>
              </Button>
            )}
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card-block mt-6 px-6 py-12 text-center">
          <p className="font-display text-[17px] text-foreground">Nothing matches that</p>
          <p className="mt-1.5 text-[12.5px] text-muted-foreground">Try another name, number, pipeline or stage.</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((lead) => (
            <LeadCard
              key={lead.id}
              lead={lead}
              process={processByLead[lead.id]}
              pipelineName={pipelineName(processByLead[lead.id])}
            />
          ))}
        </div>
      )}

      <p className="mt-6 text-[11px] text-muted-foreground">
        {config.pipelines.length} pipelines configured.{" "}
        {can(user, "settings") ? (
          <Link to="/leads/setup" className="underline underline-offset-2">
            Set up stages
          </Link>
        ) : (
          "Stages are set up in Leads setup."
        )}
      </p>
    </div>
  );
}