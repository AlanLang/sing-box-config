import { createFileRoute } from "@tanstack/react-router";
import { RuleManager } from "../components/RuleManager";

export const Route = createFileRoute("/rules")({
  component: () => <RuleManager />,
});
