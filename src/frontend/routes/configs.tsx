import { createFileRoute } from "@tanstack/react-router";
import { ConfigGenerator } from "../components/ConfigGenerator";

export const Route = createFileRoute("/configs")({
  component: ConfigGenerator,
});
