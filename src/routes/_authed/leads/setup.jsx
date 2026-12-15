import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { listCrmConfig } from "@/lib/lead-fns";
import { listTeamDirectory } from "@/lib/team-fns";
import { requireGrant } from "@/lib/permissions";
import PageHeader from "@/components/PageHeader";
import SheetConnectionsCard from "@/components/leads/SheetConnectionsCard";
import SourceDialog, { CHANNELS } from "@/components/leads/SourceDialog";
import PipelineDialog from "@/components/leads/PipelineDialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/leads/setup")({
  ...requireGrant("settings"),
  head: () => ({ meta: [{ title: "Lead sources & pipelines — PressLedger" }] }),
  component: LeadsSetupPage,
});

const ENDPOINT = "https://puregold-jams.base44.app/api/public-routes/lead-intake";

const channelLabel = (value) => CHANNELS.find((channel) => channel.value === value)?.label || "Other";

export default function LeadsSetupPage() {
  const [sourceOpen, setSourceOpen] = useState(false);
  const [editingSource, setEditingSource] = useState(null);
  const [pipelineOpen, setPipelineOpen] = useState(false);
  const [editingPipeline, setEditingPipeline] = useState(null);

  const { data: config = { pipelines: [], sources: [] } } = useQuery({
    queryKey: ["crm-config"],
    queryFn: () => listCrmConfig(),
  });
  const { data: team = [] } = useQuery({
    queryKey: ["team-directory"],
    queryFn: () => listTeamDirectory(),
  });

  return (
    <div className="mx-auto max-w-[1000px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        eyebrow="Leads"
        title="Sources & pipelines"
        lead="Where leads come from, the stages each pipeline runs through, and the sheets that stay in step with them."
      />

      <section className="card-block mt-6 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-[16px] font-semibold text-foreground">Sources and campaigns</h2>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Each lead is stamped with the source and campaign it came from.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setEditingSource(null);
              setSourceOpen(true);
            }}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add
          </Button>
        </div>

        <div className="mt-3 space-y-2">
          {config.sources.map((source) => (
            <div
              key={source.id}
              className="flex items-center justify-between gap-3 rounded-md border border-ink px-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-medium text-foreground">{source.name}</p>
                <p className="truncate text-[10.5px] text-muted-foreground">
                  {channelLabel(source.channel)}
                  {source.campaign ? ` · ${source.campaign}` : ""}
                  {source.active === false ? " · Inactive" : ""}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditingSource(source);
                  setSourceOpen(true);
                }}
                aria-label={`Edit ${source.name}`}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
          {config.sources.length === 0 && (
            <p className="rounded-md border border-dashed border-ink px-3 py-6 text-center text-[11.5px] text-muted-foreground">
              No sources yet. Add Packaging Ads, Express Ads and the rest.
            </p>
          )}
        </div>
      </section>

      <section className="card-block mt-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-[16px] font-semibold text-foreground">Pipelines</h2>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Stages run in order. The person on a stage takes over when a lead reaches it.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setEditingPipeline(null);
              setPipelineOpen(true);
            }}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add
          </Button>
        </div>

        <div className="mt-3 space-y-2">
          {config.pipelines.map((pipeline) => (
            <div key={pipeline.id} className="rounded-md border border-ink p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-foreground">{pipeline.name}</p>
                  {pipeline.description && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{pipeline.description}</p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditingPipeline(pipeline);
                    setPipelineOpen(true);
                  }}
                  aria-label={`Edit ${pipeline.name}`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {(pipeline.stages || []).map((stage, index) => (
                  <span
                    key={`${stage.name}-${index}`}
                    className="rounded-md bg-secondary px-2 py-1 text-[10.5px] font-medium text-foreground/75"
                  >
                    {index + 1}. {stage.name}
                    {stage.owner_name ? ` · ${stage.owner_name}` : ""}
                  </span>
                ))}
              </div>
              {pipeline.flexible && (
                <p className="mt-1.5 text-[10.5px] text-muted-foreground">
                  Flexible: leads can jump to any stage.
                </p>
              )}
            </div>
          ))}
          {config.pipelines.length === 0 && (
            <p className="rounded-md border border-dashed border-ink px-3 py-6 text-center text-[11.5px] text-muted-foreground">
              No pipelines yet. Add Packaging, Express, Field marketing and Cold calling.
            </p>
          )}
        </div>
      </section>

      <SheetConnectionsCard endpoint={ENDPOINT} />

      <SourceDialog
        open={sourceOpen}
        onOpenChange={setSourceOpen}
        source={editingSource}
      />
      <PipelineDialog
        open={pipelineOpen}
        onOpenChange={setPipelineOpen}
        pipeline={editingPipeline}
        team={team}
      />
    </div>
  );
}