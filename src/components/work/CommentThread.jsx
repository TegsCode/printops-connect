import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, Send } from "lucide-react";
import { addWorkComment } from "@/lib/task-fns";
import { initials, shortDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export default function CommentThread({ taskId, projectId, comments = [], loading, title = "Updates" }) {
  const queryClient = useQueryClient();
  const add = useServerFn(addWorkComment);
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!body.trim()) return;
    setSaving(true);
    try {
      await add({ data: { task_id: taskId, project_id: projectId, body } });
      setBody("");
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error?.message || "That did not go through.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card-block overflow-hidden">
      <div className="border-b border-ink/60 px-4 py-3">
        <h2 className="font-heading text-[15px] font-semibold text-foreground">{title}</h2>
        <p className="text-[11px] text-muted-foreground">Notes the people on this work can see, never the customer.</p>
      </div>

      {loading ? (
        <p className="px-4 py-6 text-center text-[12px] text-muted-foreground">Loading…</p>
      ) : comments.length === 0 ? (
        <p className="px-4 py-6 text-center text-[12px] text-muted-foreground">No updates yet.</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-2.5 px-4 py-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-foreground">
                {initials(comment.author_name || "?")}
              </span>
              <div className="min-w-0">
                <p className="text-[11.5px] text-muted-foreground">
                  <span className="font-medium text-foreground">{comment.author_name || "Team member"}</span> ·{" "}
                  {shortDate(comment.created_date)}
                </p>
                <p className="mt-0.5 whitespace-pre-line text-[13px] leading-relaxed text-foreground">
                  {comment.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="border-t border-ink/60 p-3">
        <Textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={2}
          placeholder="Add an update or ask a question…"
          aria-label="Add an update"
        />
        <div className="mt-2 flex justify-end">
          <Button type="submit" size="sm" disabled={saving || !body.trim()}>
            {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1.5 h-3.5 w-3.5" />}
            Post
          </Button>
        </div>
      </form>
    </section>
  );
}