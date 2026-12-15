import { createFileRoute } from "@tanstack/react-router";
import { requireGrant } from "@/lib/permissions";
import PageHeader from "@/components/PageHeader";
import AssistantChat from "@/components/assistant/AssistantChat";

export const Route = createFileRoute("/_authed/assistant")({
  ...requireGrant("assistant"),
  ssr: false,
  head: () => ({ meta: [{ title: "Assistant — PressLedger" }] }),
  component: AssistantPage,
});

function AssistantPage() {
  return (
    <div className="mx-auto max-w-[900px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Assistant"
        lead="Ask about the floor, the clients or the money. It reads the shop's records and answers."
      />
      <AssistantChat />
    </div>
  );
}