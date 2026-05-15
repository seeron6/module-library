import yaml from "js-yaml";

export interface ServiceConfig {
  image: string;
  ports?: string[];
  environment?: Record<string, string>;
  volumes?: string[];
  depends_on?: string[];
  restart?: string;
}

export interface ComposeFile {
  version: string;
  services: Record<string, ServiceConfig>;
  volumes?: Record<string, object | null>;
}

export type PresetName =
  | "nextjs-pg-redis"
  | "express-mongo"
  | "fastapi-pg"
  | "postgres-only"
  | "redis-only";

export interface GenerateOptions {
  preset?: PresetName;
  services?: string[];
  overrides?: Record<string, Partial<ServiceConfig>>;
  postgresVersion?: string;
  nodeVersion?: string;
  format?: "yaml" | "json";
}

const BASE_SERVICES: Record<string, ServiceConfig> = {
  postgres: {
    image: "postgres:16-alpine",
    ports: ["5432:5432"],
    environment: {
      POSTGRES_USER: "user",
      POSTGRES_PASSWORD: "password",
      POSTGRES_DB: "appdb",
    },
    volumes: ["postgres_data:/var/lib/postgresql/data"],
    restart: "unless-stopped",
  },
  redis: {
    image: "redis:7-alpine",
    ports: ["6379:6379"],
    restart: "unless-stopped",
  },
  mongo: {
    image: "mongo:7",
    ports: ["27017:27017"],
    volumes: ["mongo_data:/data/db"],
    restart: "unless-stopped",
  },
  adminer: {
    image: "adminer:latest",
    ports: ["8080:8080"],
    depends_on: ["postgres"],
  },
  "mongo-express": {
    image: "mongo-express:latest",
    ports: ["8081:8081"],
    environment: { ME_CONFIG_MONGODB_URL: "mongodb://mongo:27017/" },
    depends_on: ["mongo"],
  },
  pgadmin: {
    image: "dpage/pgadmin4:latest",
    ports: ["5050:80"],
    environment: {
      PGADMIN_DEFAULT_EMAIL: "admin@local.dev",
      PGADMIN_DEFAULT_PASSWORD: "admin",
    },
    depends_on: ["postgres"],
  },
  "redis-commander": {
    image: "rediscommander/redis-commander:latest",
    ports: ["8081:8081"],
    environment: { REDIS_HOSTS: "local:redis:6379" },
    depends_on: ["redis"],
  },
};

export const PRESETS: Record<PresetName, string[]> = {
  "nextjs-pg-redis": ["postgres", "redis"],
  "express-mongo": ["mongo", "mongo-express"],
  "fastapi-pg": ["postgres", "pgadmin"],
  "postgres-only": ["postgres", "adminer"],
  "redis-only": ["redis", "redis-commander"],
};

function mergeService(
  base: ServiceConfig,
  override: Partial<ServiceConfig>
): ServiceConfig {
  return {
    ...base,
    ...override,
    environment: { ...base.environment, ...override.environment },
    volumes: override.volumes ?? base.volumes,
  };
}

export function generateCompose(options: GenerateOptions = {}): string {
  const { preset, services, overrides = {}, format = "yaml" } = options;

  const serviceNames =
    services ?? (preset ? PRESETS[preset] : Object.keys(BASE_SERVICES));

  const resolvedServices: Record<string, ServiceConfig> = {};
  const volumeNames = new Set<string>();

  for (const name of serviceNames) {
    const base = BASE_SERVICES[name];
    if (!base) throw new Error(`Unknown service: "${name}"`);
    const merged = mergeService(base, overrides[name] ?? {});
    resolvedServices[name] = merged;
    merged.volumes?.forEach((v) => {
      const volumeName = v.split(":")[0];
      if (!volumeName.startsWith("/") && !volumeName.startsWith(".")) {
        volumeNames.add(volumeName);
      }
    });
  }

  const compose: ComposeFile = {
    version: "3.9",
    services: resolvedServices,
    ...(volumeNames.size > 0
      ? {
          volumes: Object.fromEntries([...volumeNames].map((v) => [v, null])),
        }
      : {}),
  };

  return format === "json"
    ? JSON.stringify(compose, null, 2)
    : yaml.dump(compose, { noRefs: true });
}
