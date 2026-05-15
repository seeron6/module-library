# @module-library/stack-compose-gen

CLI + programmatic API that generates `docker-compose.yml` files for common full-stack configurations. Stop copy-pasting compose files.

## Features

- Preset stacks: **Next.js + Postgres + Redis**, **Express + Mongo**, **FastAPI + Postgres**, **bare Postgres/Redis**
- Override any service option (port, image tag, env vars)
- Outputs valid YAML or JSON
- Programmatic API for use in scripts

## Install

```bash
npm install -g @module-library/stack-compose-gen
# or run without installing:
npx @module-library/stack-compose-gen
```

## CLI Usage

```bash
# Interactive preset
compose-gen --preset nextjs-pg-redis --out docker-compose.yml

# Custom service list
compose-gen --services postgres,redis,adminer --out docker-compose.yml

# Print to stdout
compose-gen --preset express-mongo
```

### Flags

| Flag | Description | Default |
|---|---|---|
| `--preset <name>` | Use a built-in preset | — |
| `--services <list>` | Comma-separated service names | — |
| `--out <file>` | Write to file (otherwise stdout) | stdout |
| `--format yaml\|json` | Output format | `yaml` |
| `--postgres-version` | Postgres image tag | `16-alpine` |
| `--node-version` | Node image tag | `20-alpine` |

## Programmatic API

```ts
import { generateCompose, PRESETS } from "@module-library/stack-compose-gen";

const yaml = generateCompose({
  preset: "nextjs-pg-redis",
  overrides: {
    postgres: { environment: { POSTGRES_DB: "myapp" } },
  },
});

console.log(yaml);
```

## Built-in Presets

| Preset | Services |
|---|---|
| `nextjs-pg-redis` | app (Next.js), postgres, redis |
| `express-mongo` | app (Express), mongo, mongo-express |
| `fastapi-pg` | app (FastAPI/uvicorn), postgres, pgadmin |
| `postgres-only` | postgres, adminer |
| `redis-only` | redis, redis-commander |
