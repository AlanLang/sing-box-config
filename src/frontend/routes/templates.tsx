import { createFileRoute } from "@tanstack/react-router";
import { TemplateManager } from "../components/TemplateManager";

export const Route = createFileRoute("/templates")({
  component: TemplateManager,
});
