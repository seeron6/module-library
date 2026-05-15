# Module Library — Triple-Threat Framework

A self-growing modular framework library. Every 24 hours, an automated routine architects and commits **three production-ready packages**, one per stack layer.

## The Daily Trinity

| Layer | Folder | What lives here |
|---|---|---|
| **A — Core Logic** | `packages/logic/` | Backend utilities: auth strategies, payment gateways, rate limiters, AI/RAG pipelines |
| **B — Interface** | `packages/ui/` | Headless React/Next.js components & hooks that interact with complex APIs |
| **C — Tooling** | `packages/tools/` | DX / DevOps utilities: compose generators, schema bridges, lint configs |

## Repository Structure

```
framework-root/
├── packages/
│   ├── logic/          # Package A  e.g. /auth-shield
│   ├── ui/             # Package B  e.g. /payment-fields-headless
│   └── tools/          # Package C  e.g. /stack-compose-gen
├── scripts/
│   └── daily_sync.py   # Calls Claude, writes packages, commits & pushes
├── registry.json       # De-duplication registry — never repeat a package
└── README.md
```

## Using a Package

Every package is fully self-contained. Copy the folder you need and run:

```bash
npm install   # or: bun install
```

No monorepo tooling required.

## Running the Automation

### Prerequisites

```bash
pip install anthropic gitpython
export ANTHROPIC_API_KEY="sk-ant-..."
```

### Manual trigger

```bash
python scripts/daily_sync.py
```

### Schedule (cron — 9 AM daily)

```cron
0 9 * * * cd /path/to/repo && python scripts/daily_sync.py >> logs/sync.log 2>&1
```

## Tech Stack Constraints

- **Language**: TypeScript (strict mode)
- **UI packages**: React 18+ with TailwindCSS
- **Runtime**: Node.js ≥ 18 and Bun compatible
- **No duplicates**: `registry.json` is checked before every generation run

## Package Count

See [`registry.json`](registry.json) for the full inventory.
