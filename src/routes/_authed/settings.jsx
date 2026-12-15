import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Pencil } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { useAuth } from "@/lib/AuthContext";
import { naira } from "@/lib/format";
import { can, requireGrant } from "@/lib/permissions";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import FieldSelect from "@/components/ui/field-select";
import ProductDialog from "@/components/settings/ProductDialog";
import WorkflowDialog from "@/components/settings/WorkflowDialog";
import TeamManager from "@/components/settings/TeamManager";

export const Route = createFileRoute("/_authed/settings")({
  ...requireGrant("settings"),
  head: () => ({ meta: [{ title: "Settings — PressLedger" }] }),
  component: SettingsPage,
});

const inputClass = "mt-1.5 h-10";

function SettingsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [account, setAccount] = useState({ code: "", name: "", type: "expense" });
  const [busy, setBusy] = useState("");
  const [productDialog, setProductDialog] = useState(null);
  const [workflowDialog, setWorkflowDialog] = useState(null);

  const { data: products = [] } = useQuery({
    queryKey: ["products"],
    queryFn: () => filterAll(base44.entities.ProductTemplate, {}, 100),
  });
  const { data: workflows = [] } = useQuery({
    queryKey: ["workflows"],
    queryFn: () => filterAll(base44.entities.WorkflowTemplate, {}, 100),
  });
  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: () => filterAll(base44.entities.Account, {}, 100),
  });

  const addAccount = async () => {
    if (!account.code.trim() || !account.name.trim()) {
      toast.error("A code and a name are needed.");
      return;
    }
    setBusy("account");
    try {
      await base44.entities.Account.create({
        code: account.code.trim(),
        name: account.name.trim(),
        account_type: account.type,
      });
      toast.success("Account added to the chart.");
      setAccount({ code: "", name: "", type: "expense" });
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error?.message || "That account could not be saved.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Settings"
        lead="The shop's own catalogue, production stages, chart of accounts and team."
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-border/70 bg-card p-5">
          <h2 className="font-display text-[19px] leading-tight text-foreground">Products</h2>
          <p className="text-[11.5px] text-muted-foreground">What the shop produces, with a default price.</p>
          <ul className="mt-3 max-h-64 divide-y divide-border/60 overflow-y-auto">
            {products.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] text-foreground">{p.name}</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    {p.category || "Uncategorised"} · {(p.spec_fields || []).length} spec fields
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {Number(p.default_unit_price) ? naira(p.default_unit_price) : "—"}
                  </span>
                  {can(user, "catalog.manage") && (
                    <button
                      type="button"
                      onClick={() => setProductDialog({ product: p })}
                      aria-label={`Edit ${p.name}`}
                      className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            ))}
            {products.length === 0 && <li className="py-4 text-[12px] text-muted-foreground">No products yet.</li>}
          </ul>
          {can(user, "catalog.manage") && (
            <Button
              size="sm"
              onClick={() => setProductDialog({ product: null })}
              className="mt-3"
            >
              Add product
            </Button>
          )}
        </section>

        <section className="rounded-2xl border border-border/70 bg-card p-5">
          <h2 className="font-display text-[19px] leading-tight text-foreground">Production workflows</h2>
          <p className="text-[11.5px] text-muted-foreground">Stages run in the order listed.</p>
          <ul className="mt-3 divide-y divide-border/60">
            {workflows.map((w) => (
              <li key={w.id} className="flex items-start justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="text-[12.5px] text-foreground">{w.name}</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    {(w.stages || []).map((s) => s.name).join(" → ")}
                  </p>
                </div>
                {can(user, "catalog.manage") && (
                  <button
                    type="button"
                    onClick={() => setWorkflowDialog({ workflow: w })}
                    aria-label={`Edit ${w.name}`}
                    className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
            {workflows.length === 0 && <li className="py-4 text-[12px] text-muted-foreground">No workflows yet.</li>}
          </ul>
          {can(user, "catalog.manage") && (
            <Button
              size="sm"
              onClick={() => setWorkflowDialog({ workflow: null })}
              className="mt-3"
            >
              Add workflow
            </Button>
          )}
        </section>

        <section className="rounded-2xl border border-border/70 bg-card p-5">
          <h2 className="font-display text-[19px] leading-tight text-foreground">Chart of accounts</h2>
          <ul className="mt-2 max-h-56 divide-y divide-border/60 overflow-y-auto">
            {accounts.map((a) => (
              <li key={a.code} className="flex items-center justify-between py-1.5">
                <span className="text-[12px] text-foreground">
                  <span className="font-mono text-[11px] text-muted-foreground">{a.code}</span> {a.name}
                </span>
                <span className="text-[10.5px] capitalize text-muted-foreground">{a.account_type}</span>
              </li>
            ))}
          </ul>
          {can(user, "accounts.manage") && (
            <>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Input
              value={account.code}
              onChange={(e) => setAccount({ ...account, code: e.target.value })}
              placeholder="Code"
              className="h-9"
            />
            <Input
              value={account.name}
              onChange={(e) => setAccount({ ...account, name: e.target.value })}
              placeholder="Account name"
              className="h-9"
            />
            <FieldSelect
              value={account.type}
              onValueChange={(next) => setAccount({ ...account, type: next })}
              size="md"
              options={["asset", "liability", "equity", "income", "expense"].map((t) => ({
                value: t,
                label: t,
              }))}
            />
          </div>
          <Button
            size="sm"
            onClick={addAccount}
            disabled={busy !== ""}
            className="mt-2"
          >
            {busy === "account" && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            Add account
          </Button>
            </>
          )}
        </section>

        {can(user, "team.manage") && <TeamManager />}
      </div>

      <ProductDialog
        open={Boolean(productDialog)}
        onOpenChange={(next) => !next && setProductDialog(null)}
        product={productDialog?.product || null}
        onSaved={() => queryClient.invalidateQueries()}
      />
      <WorkflowDialog
        open={Boolean(workflowDialog)}
        onOpenChange={(next) => !next && setWorkflowDialog(null)}
        workflow={workflowDialog?.workflow || null}
        products={products}
        onSaved={() => queryClient.invalidateQueries()}
      />
    </div>
  );
}