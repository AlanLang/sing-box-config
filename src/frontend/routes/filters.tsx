import { createFileRoute } from "@tanstack/react-router";
import { FilterManager } from "../components/FilterManager";

export const Route = createFileRoute("/filters")({
  component: () => <FilterManager />,
});
