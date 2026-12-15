import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2, Send, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import MessageBubble from "@/components/assistant/MessageBubble";

const AGENT = "shop_assistant";
const SUGGESTIONS = [
  "What is on the floor right now?",
  "Who owes me money, and how much?",
  "Which jobs are waiting on client approval?",
];

export default function AssistantChat() {
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const result = await base44.agents.listConversations({ agent_name: AGENT });
        const list = Array.isArray(result) ? result : result?.items || result?.conversations || [];
        const conversationRow =
          list[0] ||
          (await base44.agents.createConversation({
            agent_name: AGENT,
            metadata: { name: "Shop assistant", description: "Operations chat" },
          }));
        const full = (await base44.agents.getConversation(conversationRow.id)) || conversationRow;
        if (!alive) return;
        setConversation(full);
        setMessages(full.messages || []);
      } catch (error) {
        toast.error("The assistant could not start. Try again in a moment.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!conversation?.id) return;
    const unsubscribe = base44.agents.subscribeToConversation(conversation.id, (data) => {
      if (data?.messages) setMessages(data.messages);
    });
    return () => unsubscribe();
  }, [conversation?.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const send = async (text) => {
    const content = (text ?? input).trim();
    if (!content || !conversation || sending) return;
    setInput("");
    setSending(true);
    try {
      await base44.agents.addMessage(conversation, { role: "user", content });
      setMessages((previous) => [...previous, { role: "user", content }]);
    } catch (error) {
      toast.error(error?.message || "That message did not send.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-5 flex h-[calc(100vh-230px)] min-h-[440px] flex-col overflow-hidden rounded-2xl border border-border/70 bg-card">
      <div className="flex-1 space-y-3.5 overflow-y-auto p-4 sm:p-5">
        {loading && <p className="text-[13px] text-muted-foreground">Waking the assistant…</p>}

        {!loading && messages.length === 0 && (
          <div className="mx-auto max-w-md py-6 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <Sparkles className="h-5 w-5" />
            </span>
            <p className="mt-3 font-display text-[21px] leading-tight text-foreground">Ask about the shop</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Jobs on the floor, who owes what, what is waiting on a client.
            </p>
            <div className="mt-4 space-y-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => send(suggestion)}
                  className="block w-full rounded-xl border border-border px-3 py-2 text-left text-[12px] text-foreground transition-colors hover:bg-secondary"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <MessageBubble key={message.id || index} message={message} />
        ))}
        {sending && <p className="text-[11.5px] text-muted-foreground">Thinking…</p>}
        <div ref={endRef} />
      </div>

      <form
        data-tour="assistant-composer"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
        className="flex items-end gap-2 border-t border-border/70 p-3"
      >
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            send();
          }}
          enterKeyHint="send"
          rows={1}
          placeholder="Ask about a job, a client or the money…"
          className="max-h-32 flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-[13px] outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
        <button
          type="submit"
          disabled={!input.trim() || sending || !conversation}
          aria-label="Send"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground disabled:opacity-50"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}