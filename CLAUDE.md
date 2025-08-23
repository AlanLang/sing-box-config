# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a **Sing-box Configuration Generator** - a full-stack web application that helps users manage sing-box configuration templates, airport subscriptions, and generate custom configurations.

### Key Features
- 📋 **Template Management** - Create and manage sing-box configuration templates
- 🔗 **Subscription Management** - Add multiple airport subscription sources with auto-refresh
- ⚙️ **Configuration Generation** - Combine templates with subscriptions to generate custom configs
- 📱 **Web Interface** - Intuitive React-based user interface
- 💾 **File Storage** - Lightweight file-based storage system
- 🚀 **High Performance** - Rust backend with React frontend

## Development Commands

**Note: This project uses Bun for frontend package management**

Frontend development:
- `bun install` - Install frontend dependencies
- `bun run dev` - Start development server with hot reload
- `bun run build` - Build frontend for production (outputs to `web/` directory)
- `bun run preview` - Preview production build

Code quality:
- `bun run check` - Run Biome linter and formatter with auto-fix
- `bun run format` - Format code with Biome
- `cargo fmt` - Format Rust code

Backend development:
- `cargo run` - Start Rust backend server (default port 3005)
- `cargo build` - Build Rust backend
- `cargo check` - Check Rust code without building

Environment configuration:
- Copy `.env.example` to `.env` to customize settings
- `PORT` - Server port (default: 3005)
- `RUST_LOG` - Log level (error, warn, info, debug, trace)

## Architecture

This is a full-stack sing-box configuration management application:

**Backend (Rust)**:
- **Axum** web framework serving on configurable port (default: 3005)
- **File-based storage** in `data/` directory (templates, subscriptions, configs)
- **HTTP client** (reqwest) for fetching subscription data
- **Multi-format parser** supporting ss://, vmess://, trojan://, and sing-box formats
- **Configuration generator** that merges templates with subscription nodes
- **Caching system** to avoid repeated subscription requests

**Frontend (React 19 + TypeScript)**:
- **Modern UI** with Tailwind CSS styling
- **Component-based** architecture with Navigation, TemplateManager, SubscriptionManager, ConfigGenerator
- **API service layer** for backend communication
- **Responsive design** for various screen sizes
- **Real-time feedback** with loading states and error handling

**Data Flow**:
1. Templates define base sing-box configurations
2. Subscriptions provide proxy nodes from various airports
3. Configuration generator merges template + selected subscriptions
4. Each subscription creates its own selector group
5. Generated configs get unique download tokens

## API Endpoints

### Template Management
- `GET /api/templates` - List all templates
- `GET /api/templates/{id}` - Get template details
- `POST /api/templates` - Create new template

### Subscription Management  
- `GET /api/subscriptions` - List all subscriptions
- `POST /api/subscriptions` - Create new subscription
- `POST /api/subscriptions/{id}/refresh` - Refresh subscription cache

### Configuration Management
- `GET /api/configs` - List all configurations
- `POST /api/configs` - Create new configuration
- `POST /api/configs/{id}/generate` - Generate config file

### Download Service
- `GET /download/{token}` - Download generated configuration

## Data Storage Structure

```
data/
├── templates/              # Configuration templates
│   ├── templates.json      # Template index
│   └── {id}.json          # Individual template configs
├── subscriptions/          # Airport subscriptions
│   ├── subscriptions.json  # Subscription index
│   └── cache/             # Cached subscription data
│       └── sub-{id}.json  # Cached nodes per subscription
├── configs/               # Generated configurations
│   ├── configs.json       # Configuration index
│   └── generated/         # Generated config files
│       └── {token}.json   # Downloadable configurations
└── downloads/             # Download token mappings
    └── downloads.json     # Token to config relationships
```

## Project Structure

### Backend (Rust)
- `src/main.rs` - Application entry point and server setup
- `src/models.rs` - Data structures and types
- `src/storage.rs` - File-based storage management
- `src/subscription.rs` - Subscription fetching and parsing
- `src/config_generator.rs` - Template + subscription merging logic  
- `src/api.rs` - HTTP API endpoints
- `src/init_demo.rs` - Demo template initialization

### Frontend (React)
- `src/index.tsx` - React application entry point
- `src/frontend/index.tsx` - Main App component with routing
- `src/frontend/components/` - React components:
  - `Navigation.tsx` - Tab navigation
  - `TemplateManager.tsx` - Template management UI
  - `SubscriptionManager.tsx` - Subscription management UI
  - `ConfigGenerator.tsx` - Configuration creation UI
- `src/frontend/lib/api.ts` - API service layer

### Configuration & Build
- `Cargo.toml` - Rust dependencies
- `package.json` - Node.js/Bun dependencies  
- `rsbuild.config.ts` - Frontend build configuration
- `biome.json` - Code formatting and linting rules
- `templates/demo.json` - Demo template (automatically imported on first run)

## Development Notes

**Initialization**: On first run, the app automatically creates storage directories and imports the demo template from `templates/demo.json`.

**Subscription Processing**: The app supports multiple subscription formats and creates individual selector groups for each subscription, allowing users to choose between different airport providers.

**Configuration Generation**: Templates serve as base configurations, with subscription nodes dynamically inserted into appropriate selector groups. The main "Select" selector contains all subscription groups.

**Error Handling**: The frontend provides user-friendly error messages, while the backend logs detailed error information for debugging.