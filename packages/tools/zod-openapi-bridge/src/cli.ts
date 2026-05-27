#!/usr/bin/env node
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { OpenApiBuilder } from "./builder";

interface CliArgs {
  input: string;
  output: string;
  format: "json" | "yaml";
  export: string;
}

function parseArgs(argv: string[]): CliArgs {
  const args: Partial<CliArgs> = { format: "json", export: "default" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-o" || a === "--out") args.output = argv[++i];
    else if (a === "--format") args.format = argv[++i] as "json" | "yaml";
    else if (a === "--export") args.export = argv[++i];
    else if (a === "-h" || a === "--help") {
      printHelp();
      process.exit(0);
    } else if (!args.input && !a.startsWith("-")) {
      args.input = a;
    }
  }
  if (!args.input) {
    printHelp();
    process.exit(1);
  }
  if (!args.output) args.output = "openapi.json";
  return args as CliArgs;
}

function printHelp(): void {
  process.stdout.write(`zod-openapi-bridge — generate OpenAPI 3.1 from Zod schemas

Usage:
  zod-openapi-bridge <input> [options]

Options:
  -o, --out <file>     Output file (default: openapi.json)
      --format <fmt>   json | yaml (default: json)
      --export <name>  Named export to use from the input module (default: default)
  -h, --help           Show this message

The input module must export an OpenApiBuilder instance, or a plain spec object,
or a function returning one. CommonJS and ESM both work.

Example:
  zod-openapi-bridge src/routes.ts -o public/openapi.json
`);
}

async function loadInput(file: string, exportName: string): Promise<unknown> {
  const abs = isAbsolute(file) ? file : resolve(process.cwd(), file);
  const url = pathToFileURL(abs).href;
  const mod = (await import(url)) as Record<string, unknown>;
  const target = mod[exportName] ?? (mod as { default?: unknown }).default;
  if (target === undefined) {
    throw new Error(`Module ${file} has no export named "${exportName}"`);
  }
  return typeof target === "function" ? (target as () => unknown)() : target;
}

function toSpec(target: unknown): Record<string, unknown> {
  if (target instanceof OpenApiBuilder) return target.build();
  if (target && typeof target === "object") return target as Record<string, unknown>;
  throw new Error("Input must export an OpenApiBuilder, a plain spec object, or a function returning one.");
}

function toYaml(value: unknown, indent = 0): string {
  const pad = "  ".repeat(indent);
  if (value === null) return "null";
  if (typeof value === "string") {
    return /[:#\-?{}[\]&*!|>'"%@`,\n]/.test(value) ? JSON.stringify(value) : value;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    return value.map((v) => `\n${pad}- ${toYamlInline(v, indent + 1)}`).join("");
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return "{}";
    return entries
      .map(([k, v]) => {
        if (v !== null && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length) {
          return `\n${pad}${k}:${toYaml(v, indent + 1)}`;
        }
        if (Array.isArray(v) && v.length) {
          return `\n${pad}${k}:${toYaml(v, indent + 1)}`;
        }
        return `\n${pad}${k}: ${toYamlInline(v, indent + 1)}`;
      })
      .join("");
  }
  return "";
}

function toYamlInline(value: unknown, indent: number): string {
  if (value === null) return "null";
  if (typeof value !== "object") return toYaml(value, indent);
  return toYaml(value, indent).trimStart();
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const target = await loadInput(args.input, args.export);
  const spec = toSpec(target);
  const content =
    args.format === "yaml" ? toYaml(spec).trimStart() + "\n" : JSON.stringify(spec, null, 2);
  const outPath = isAbsolute(args.output) ? args.output : resolve(process.cwd(), args.output);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, content, "utf8");
  process.stdout.write(`Wrote ${outPath}\n`);
}

main().catch((err) => {
  process.stderr.write(`Error: ${(err as Error).message}\n`);
  process.exit(1);
});
