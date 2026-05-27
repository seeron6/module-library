import type { ZodTypeAny } from "zod";
import { z } from "zod";
import type { JsonSchema } from "./types";

interface ConvertCtx {
  components: Map<string, JsonSchema>;
  refByZod: Map<ZodTypeAny, string>;
}

export function createContext(named?: Record<string, ZodTypeAny>): ConvertCtx {
  const ctx: ConvertCtx = {
    components: new Map<string, JsonSchema>(),
    refByZod: new Map<ZodTypeAny, string>(),
  };
  if (named) {
    for (const [name, schema] of Object.entries(named)) {
      const json = zodToJsonSchema(schema, ctx);
      ctx.components.set(name, json);
      ctx.refByZod.set(schema, `#/components/schemas/${name}`);
    }
  }
  return ctx;
}

export function getComponentSchemas(ctx: ConvertCtx): Record<string, JsonSchema> {
  return Object.fromEntries(ctx.components.entries());
}

export function zodToJsonSchema(schema: ZodTypeAny, ctx: ConvertCtx): JsonSchema {
  const ref = ctx.refByZod.get(schema);
  if (ref) return { $ref: ref };

  const def = schema._def;
  const typeName = def.typeName as string;
  const description = (schema.description as string | undefined) ?? def.description;

  const out = convertByTypeName(schema, typeName, ctx);
  if (description && !out.$ref) out.description = description;
  return out;
}

function convertByTypeName(schema: ZodTypeAny, typeName: string, ctx: ConvertCtx): JsonSchema {
  const def = schema._def;

  switch (typeName) {
    case "ZodString": {
      const out: JsonSchema = { type: "string" };
      for (const check of def.checks ?? []) {
        if (check.kind === "min") out.minLength = check.value;
        if (check.kind === "max") out.maxLength = check.value;
        if (check.kind === "regex") out.pattern = check.regex.source;
        if (check.kind === "email") out.format = "email";
        if (check.kind === "url") out.format = "uri";
        if (check.kind === "uuid") out.format = "uuid";
        if (check.kind === "datetime") out.format = "date-time";
      }
      return out;
    }
    case "ZodNumber": {
      const out: JsonSchema = { type: "number" };
      for (const check of def.checks ?? []) {
        if (check.kind === "int") out.type = "integer";
        if (check.kind === "min") out.minimum = check.value;
        if (check.kind === "max") out.maximum = check.value;
      }
      return out;
    }
    case "ZodBigInt":
      return { type: "integer", format: "int64" };
    case "ZodBoolean":
      return { type: "boolean" };
    case "ZodDate":
      return { type: "string", format: "date-time" };
    case "ZodLiteral":
      return { enum: [def.value], type: typeofToJson(typeof def.value) };
    case "ZodEnum":
      return { type: "string", enum: def.values as unknown[] };
    case "ZodNativeEnum":
      return { enum: Object.values(def.values as Record<string, unknown>) };
    case "ZodArray":
      return { type: "array", items: zodToJsonSchema(def.type as ZodTypeAny, ctx) };
    case "ZodObject": {
      const shape = (def.shape as () => Record<string, ZodTypeAny>)();
      const properties: Record<string, JsonSchema> = {};
      const required: string[] = [];
      for (const [key, value] of Object.entries(shape)) {
        properties[key] = zodToJsonSchema(value, ctx);
        if (!isOptional(value)) required.push(key);
      }
      const out: JsonSchema = { type: "object", properties };
      if (required.length) out.required = required;
      if (def.unknownKeys === "strict") out.additionalProperties = false;
      else if (def.catchall && def.catchall._def?.typeName !== "ZodNever") {
        out.additionalProperties = zodToJsonSchema(def.catchall as ZodTypeAny, ctx);
      }
      return out;
    }
    case "ZodUnion":
    case "ZodDiscriminatedUnion": {
      const options = (def.options as ZodTypeAny[]) ?? [];
      return { oneOf: options.map((o) => zodToJsonSchema(o, ctx)) };
    }
    case "ZodIntersection":
      return {
        allOf: [
          zodToJsonSchema(def.left as ZodTypeAny, ctx),
          zodToJsonSchema(def.right as ZodTypeAny, ctx),
        ],
      };
    case "ZodOptional":
      return zodToJsonSchema(def.innerType as ZodTypeAny, ctx);
    case "ZodNullable": {
      const inner = zodToJsonSchema(def.innerType as ZodTypeAny, ctx);
      return { anyOf: [inner, { type: "null" }] };
    }
    case "ZodDefault": {
      const inner = zodToJsonSchema(def.innerType as ZodTypeAny, ctx);
      inner.default = def.defaultValue();
      return inner;
    }
    case "ZodRecord":
      return {
        type: "object",
        additionalProperties: zodToJsonSchema(def.valueType as ZodTypeAny, ctx),
      };
    case "ZodTuple":
      return {
        type: "array",
        items: { oneOf: (def.items as ZodTypeAny[]).map((i) => zodToJsonSchema(i, ctx)) },
      };
    case "ZodAny":
    case "ZodUnknown":
      return {};
    case "ZodNull":
      return { type: "null" };
    case "ZodVoid":
    case "ZodNever":
    case "ZodUndefined":
      return { not: {} } as unknown as JsonSchema;
    case "ZodEffects":
      return zodToJsonSchema(def.schema as ZodTypeAny, ctx);
    case "ZodLazy":
      return zodToJsonSchema((def.getter as () => ZodTypeAny)(), ctx);
    case "ZodBranded":
    case "ZodReadonly":
      return zodToJsonSchema(def.type as ZodTypeAny, ctx);
    case "ZodPipeline":
      return zodToJsonSchema(def.out as ZodTypeAny, ctx);
    default:
      return {};
  }
}

function typeofToJson(t: string): string {
  switch (t) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    default:
      return "string";
  }
}

function isOptional(schema: ZodTypeAny): boolean {
  const tn = schema._def.typeName as string;
  if (tn === "ZodOptional" || tn === "ZodDefault") return true;
  return schema.isOptional?.() ?? false;
}

export { z };
