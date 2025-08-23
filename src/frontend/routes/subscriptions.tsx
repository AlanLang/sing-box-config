import { createFileRoute } from "@tanstack/react-router";
import { SubscriptionManager } from "../components/SubscriptionManager";

export const Route = createFileRoute("/subscriptions")({
  component: SubscriptionManager,
});
