import { createContext, getComponentSchemas, zodToJsonSchema } from "./convert";
import type {
  HttpMethod,
  JsonSchema,
  RouteDefinition,
  RouteParam,
  SpecOptions,
} from "./types";
import type { ZodTypeAny } from "zod";

export class OpenApiBuilder {
  private readonly routes: RouteDefinition[] = [];
  private readonly options: SpecOptions;

  constructor(options: SpecOptions) {
    this.options = options;
  }

  route(def: RouteDefinition): this {
    this.routes.push(def);
    return this;
  }

  get(path: string, def: Omit<RouteDefinition, "method" | "path">): this {
    return this.route({ ...def, method: "get", path });
  }
  post(path: string, def: Omit<RouteDefinition, "method" | "path">): this {
    return this.route({ ...def, method: "post", path });
  }
  put(path: string, def: Omit<RouteDefinition, "method" | "path">): this {
    return this.route({ ...def, method: "put", path });
  }
  patch(path: string, def: Omit<RouteDefinition, "method" | "path">): this {
    return this.route({ ...def, method: "patch", path });
  }
  delete(path: string, def: Omit<RouteDefinition, "method" | "path">): this {
    return this.route({ ...def, method: "delete", path });
  }

  build(): Record<string, unknown> {
    const ctx = createContext(this.options.components);
    const paths: Record<string, Record<HttpMethod, unknown>> = {};

    for (const route of this.routes) {
      const op: Record<string, unknown> = {};
      if (route.summary) op.summary = route.summary;
      if (route.description) op.description = route.description;
      if (route.tags) op.tags = route.tags;
      if (route.operationId) op.operationId = route.operationId;
      if (route.security) op.security = route.security;

      if (route.params?.length) {
        op.parameters = route.params.map((p) => buildParam(p, ctx));
      }

      if (route.body) {
        op.requestBody = {
          description: route.body.description,
          required: true,
          content: {
            [route.body.contentType ?? "application/json"]: {
              schema: zodToJsonSchema(route.body.schema, ctx),
            },
          },
        };
      }

      const responses: Record<string, unknown> = {};
      for (const [status, r] of Object.entries(route.responses)) {
        const entry: Record<string, unknown> = { description: r.description };
        if (r.schema) {
          entry.content = {
            [r.contentType ?? "application/json"]: { schema: zodToJsonSchema(r.schema, ctx) },
          };
        }
        responses[status] = entry;
      }
      op.responses = responses;

      const pathKey = route.path;
      paths[pathKey] = paths[pathKey] ?? ({} as Record<HttpMethod, unknown>);
      paths[pathKey][route.method] = op;
    }

    const components: Record<string, unknown> = {};
    const schemas = getComponentSchemas(ctx);
    if (Object.keys(schemas).length) components.schemas = schemas;
    if (this.options.securitySchemes) components.securitySchemes = this.options.securitySchemes;

    const spec: Record<string, unknown> = {
      openapi: "3.1.0",
      info: this.options.info,
      paths,
    };
    if (this.options.servers) spec.servers = this.options.servers;
    if (Object.keys(components).length) spec.components = components;
    return spec;
  }
}

function buildParam(
  param: RouteParam,
  ctx: ReturnType<typeof createContext>,
): Record<string, unknown> {
  const schema: JsonSchema = zodToJsonSchema(param.schema as ZodTypeAny, ctx);
  return {
    name: param.name,
    in: param.in,
    required: param.in === "path" ? true : (param.required ?? false),
    description: param.description,
    schema,
  };
}
