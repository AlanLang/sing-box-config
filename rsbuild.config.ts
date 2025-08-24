import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import { TanStackRouterRspack } from "@tanstack/router-plugin/rspack";

export default defineConfig({
  plugins: [pluginReact()],
  output: {
    distPath: {
      root: "web",
    },
  },
  html: {
    title: "SingBoxConfig",
  },
  environments: {
    web: {
      source: {
        define: {
          "process.env.NODE_ENV": JSON.stringify(
            process.env.NODE_ENV || "production",
          ),
        },
      },
    },
  },
  tools: {
    postcss: {
      plugins: [
        [
          require("@tailwindcss/postcss"),
          {
            content: ["./src/**/*.{js,jsx,ts,tsx}"],
          },
        ],
      ],
    },
    rspack: {
      plugins: [
        TanStackRouterRspack({
          routesDirectory: "./src/frontend/routes",
          generatedRouteTree: "./src/frontend/routeTree.gen.ts",
        }),
      ],
    },
  },
});
