import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  deleteSheetConnection,
  getSheetConnections,
  saveSheetConnection,
  syncSheetLeads,
} from "@/lib/sheet-fns";
import { buildIntakeScript } from "@/lib/appsScript";
import DirectionSwitch from "@/components/leads/DirectionSwitch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const DIRECTIONS = [
  { value: "sheet_to_app", label: "Sheet to app", help: "Changes in the sheet come here. The app never writes back." },
  { value: "two_way", label: "Two-way", help: "Changes go both ways." },
  { value: "app_to_sheet", label: "App to sheet", help: "Changes here are written to the sheet. Sheet edits are not pulled in." },
];

const directionHelp = (value) => DIRECTIONS.find((item) => item.value === value)?.help || "";

const lastSyncLabel = (value) => {
  const [stamp, summary] = String(value || "").split("|");
  if (!stamp) return "";
  const date = new Date(stamp);
  const when = Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-NG", {
        timeZone: "Africa/Lagos",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
  return `Last sync${when ? ` ${when}` : ""}${summary ? ` · ${summary}` : ""}`;
};

export default function SheetConnectionsCard({ endpoint }) {
  const queryClient = useQueryClient();
  const { data = { connections: [] } } = useQuery({
    queryKey: ["sheet-connections"],
    queryFn: () => getSheetConnections(),
  });
  const connections = data.connections || [];
  const pullable = connections.filter(
    (connection) => (connection.sync_direction || "sheet_to_app") !== "app_to_sheet",
  );

  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [direction, setDirection] = useState("sheet_to_app");
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [openScript, setOpenScript] = useState("");
  const [removing, setRemoving] = useState("");
  const [savingDirection, setSavingDirection] = useState("");
  const [pendingDirections, setPendingDirections] = useState({});

  const copy = async (text) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        toast.success("Script copied. Paste it into that sheet's Apps Script.");
        return;
      }
    } catch {
      // Fall through to the older copy command.
    }

    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "0";
    area.style.width = "1px";
    area.style.height = "1px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    area.setSelectionRange(0, text.length);

    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    document.body.removeChild(area);

    if (copied) toast.success("Script copied. Paste it into that sheet's Apps Script.");
    else toast.error("Could not copy automatically. Show the script and copy it by hand.");
  };

  const add = async (event) => {
    event.preventDefault();
    if (!name.trim() || !url.trim()) {
      toast.error("Add a sheet name and its /exec address.");
      return;
    }
    setSaving(true);
    try {
      await saveSheetConnection({
        data: { name: name.trim(), url: url.trim(), sync_direction: direction },
      });
      await queryClient.invalidateQueries({ queryKey: ["sheet-connections"] });
      setName("");
      setUrl("");
      setDirection("sheet_to_app");
      toast.success("Sheet added. Copy its script into that sheet, then run setup().");
    } catch (error) {
      toast.error(error.message || "Could not add the sheet.");
    } finally {
      setSaving(false);
    }
  };

  const changeDirection = async (connection, sync_direction) => {
    const current = pendingDirections[connection.id] || connection.sync_direction || "sheet_to_app";
    if (current === sync_direction) return;

    // The switch moves straight away; the save happens behind it and only an
    // error puts the old direction back.
    setPendingDirections((prev) => ({ ...prev, [connection.id]: sync_direction }));
    setSavingDirection(connection.id);
    try {
      await saveSheetConnection({
        data: {
          id: connection.id,
          name: connection.name,
          url: connection.url,
          sync_direction,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["sheet-connections"] });
      setPendingDirections((prev) => {
        if (prev[connection.id] !== sync_direction) return prev;
        const next = { ...prev };
        delete next[connection.id];
        return next;
      });
      toast.success("Direction saved. Copy this sheet's script again and redeploy so it matches.");
    } catch (error) {
      setPendingDirections((prev) => {
        if (prev[connection.id] !== sync_direction) return prev;
        const next = { ...prev };
        delete next[connection.id];
        return next;
      });
      toast.error(error.message || "Could not change the direction.");
    } finally {
      setSavingDirection("");
    }
  };

  const remove = async (connection) => {
    if (!window.confirm(`Remove ${connection.name}?`)) return;
    setRemoving(connection.id);
    try {
      await deleteSheetConnection({ data: { id: connection.id } });
      await queryClient.invalidateQueries({ queryKey: ["sheet-connections"] });
      toast.success(`${connection.name} removed.`);
    } catch (error) {
      toast.error(error.message || "Could not remove the sheet.");
    } finally {
      setRemoving("");
    }
  };

  const sync = async () => {
    setSyncing(true);
    try {
      const result = await syncSheetLeads();
      await queryClient.invalidateQueries();
      const parts = [`${result.created} new`, `${result.updated} updated`];
      if (result.merged) parts.push(`${result.merged} merged`);
      if (result.skipped) parts.push(`${result.skipped} skipped`);
      toast.success(`${parts.join(", ")}${result.more ? ". More rows are waiting; sync again." : "."}`, {
        description: result.summaries?.join(" · ") || "",
      });
    } catch (error) {
      toast.error(error.message || "Could not reach the sheets.");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <section className="card-block mt-4 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-[16px] font-semibold text-foreground">Google Sheets</h2>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Connect as many sheets as you need. Choose the direction for each one.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={sync} disabled={syncing || !pullable.length}>
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Syncing…" : "Sync all sheets"}
        </Button>
      </div>

      <ol className="mt-3 space-y-1.5 text-[12px] text-foreground/80">
        <li>1. For each sheet, add its name, /exec address and direction below.</li>
        <li>2. Copy that sheet's script into Extensions, then Apps Script.</li>
        <li>3. Replace PASTE_YOUR_INTAKE_SECRET_HERE with the phrase saved as LEAD_INTAKE_SECRET.</li>
        <li>4. Run setup() once, then Deploy, Manage deployments, edit, Version: New version, Deploy.</li>
        <li>Changing a sheet's direction? Copy its script again and redeploy.</li>
      </ol>

      <form onSubmit={add} className="mt-4 grid gap-2 sm:grid-cols-[1fr_1.6fr_auto_auto] sm:items-end">
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Sheet name, e.g. Packaging leads"
        />
        <Input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://script.google.com/macros/s/.../exec"
          className="font-mono text-[11px]"
        />
        <div className="min-w-[186px]">
          <span className="mb-1.5 block text-[11.5px] text-muted-foreground">Direction</span>
          <DirectionSwitch value={direction} onChange={setDirection} />
        </div>
        <Button type="submit" disabled={saving} className="shrink-0">
          <Plus className="mr-1.5 h-3.5 w-3.5" /> {saving ? "Adding…" : "Add sheet"}
        </Button>
      </form>
      <p className="mt-1 text-[10.5px] text-muted-foreground">{directionHelp(direction)}</p>

      <div className="mt-3 space-y-2">
        {connections.map((connection) => {
          const currentDirection = pendingDirections[connection.id] || connection.sync_direction || "sheet_to_app";
          const script = buildIntakeScript(endpoint, connection.id, currentDirection);
          return (
            <div key={connection.id} className="rounded-md border border-ink p-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold text-foreground">{connection.name}</p>
                  <p className="truncate font-mono text-[10.5px] text-muted-foreground">{connection.url}</p>
                  {currentDirection === "app_to_sheet" ? (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Changes here are written to this sheet.
                    </p>
                  ) : connection.last_sync ? (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[hsl(var(--success))]">
                      <Check className="h-3.5 w-3.5" /> {lastSyncLabel(connection.last_sync)}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Not synced yet. Press Sync all sheets.
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => copy(script)}>
                    <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy script
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setOpenScript(openScript === connection.id ? "" : connection.id)}
                  >
                    {openScript === connection.id ? "Hide script" : "Show script"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => remove(connection)}
                    disabled={removing === connection.id}
                    aria-label={`Remove ${connection.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Direction
                </span>
                <DirectionSwitch
                  value={currentDirection}
                  onChange={(next) => changeDirection(connection, next)}
                />
                <span className="text-[11px] font-medium text-foreground">
                  {DIRECTIONS.find((item) => item.value === currentDirection)?.label}
                </span>
                {savingDirection === connection.id && (
                  <span className="text-[10.5px] text-muted-foreground">Saving…</span>
                )}
              </div>
              <p className="mt-1 text-[10.5px] text-muted-foreground">
                {directionHelp(currentDirection)}
              </p>

              {openScript === connection.id && (
                <pre className="mt-2 max-h-[260px] select-all overflow-auto rounded-md bg-panel p-3 font-mono text-[10.5px] leading-relaxed text-panel-foreground">
                  {script}
                </pre>
              )}
            </div>
          );
        })}
        {connections.length === 0 && (
          <p className="rounded-md border border-dashed border-ink px-3 py-6 text-center text-[11.5px] text-muted-foreground">
            No sheets connected yet. Add the first one above.
          </p>
        )}
      </div>

      <div className="mt-3 rounded-md border border-gold/50 bg-gold/10 px-3 py-2.5">
        <p className="text-[11.5px] font-medium text-foreground">
          In each script, replace{" "}
          <span className="rounded bg-card px-1 py-0.5 font-mono text-[10.5px]">
            PASTE_YOUR_INTAKE_SECRET_HERE
          </span>{" "}
          with the phrase you saved as LEAD_INTAKE_SECRET.
        </p>
        <p className="mt-1 text-[10.5px] text-muted-foreground">
          Forgotten it? Set a new LEAD_INTAKE_SECRET in Secrets and paste that one instead.
        </p>
      </div>
    </section>
  );
}