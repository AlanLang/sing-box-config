# Repository Guidelines

## Project Structure & Module Organization
`src/` hosts the Rust backend (entry in `main.rs`, API wiring in `api.rs`, storage/parsing helpers in `storage.rs` and `subscription.rs`). React 19 code is colocated under `src/frontend/` with `components/` (feature UIs + shadcn/ui wrappers), `lib/` (hooks, API client), and shared Tailwind styles. Persistent artifacts such as templates, subscriptions, and config metadata live under `data/`; build artifacts land in `web/`. Tooling roots include `rsbuild.config.ts`, `tsconfig.json`, `biome.json`, and `rustfmt.toml`.

## Build, Test & Development Commands
`cargo run` starts the Axum API and serves the compiled frontend at http://localhost:3005, while `cargo watch -x run` keeps it hot-reloading. Frontend authors typically use `bun run dev` for Rsbuild’s dev server and `bun run build` for optimized bundles. Quality gates are `cargo check`, `cargo fmt`, `bun run check`, and `bun run format`; run them locally to avoid husky rejections.

## Coding Style & Naming Conventions
Follow Rust 2024 defaults with 4-space indent and grouped imports (enforced via `rustfmt`). Keep module names and files snake_case, and prefer expressive enums/structs for configuration domains. TypeScript files must use strict typing, PascalCase React components in `components/`, camelCase hooks/utilities, and Tailwind utility classes for layout. Rely on shadcn/ui primitives before adding new design tokens.

## Testing Guidelines
Place Rust unit tests inside the corresponding module using `#[cfg(test)]` blocks; run them with `cargo test` and target subscription parsing, JSON generation, and file persistence edge cases. When frontend logic becomes stateful, add Vitest specs under `src/frontend/__tests__/` and snapshot key flows (template creation, subscription refresh). Prefer descriptive names such as `creates_selector_group_for_each_subscription` so CI logs stay readable.

## Commit & Pull Request Guidelines
Commits follow a Conventional Commit flavor (`feat:`, `fix:`, `chore:`) and should stay focused on one logical change; reference tickets when possible. Husky runs Biome, TypeScript, and Cargo checks pre-commit, so resolve failures locally before retrying. Pull requests need a short problem statement, implementation notes, any new commands or migrations, and screenshots/gifs when UI output shifts. Mention manual test steps reviewers can replay (e.g., “bun run dev, create template, download config”).

## Security & Configuration Tips
Never commit secrets inside `data/`; prefer environment variables and document required keys in README updates. Validate subscription URLs via the helper layer in `subscription.rs` to block unsupported schemes, and sanitize template JSON with serde to avoid corrupting shared storage.
