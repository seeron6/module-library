import type { z, ZodTypeAny } from "zod";

export type HttpMethod = "get" | "post" | "put" | "patch" | "delete" | "head" | "options";

export interface JsonSchema {
  type?: string | string[];
  format?: string;
  description?: string;
  enum?: unknown[];
  default?: unknown;
  example?: unknown;
  items?: JsonSchema;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean | JsonSchema;
  oneOf?: JsonSchema[];
  anyOf?: JsonSchema[];
  allOf?: JsonSchema[];
  nullable?: boolean;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  $ref?: string;
}

export interface RouteParam {
  name: string;
  in: "query" | "path" | "header" | "cookie";
  schema: ZodTypeAny;
  required?: boolean;
  description?: string;
}

export interface RouteDefinition {
  method: HttpMethod;
  path: string;
  summary?: string;
  description?: string;
  tags?: string[];
  operationId?: string;
  params?: RouteParam[];
  body?: { schema: ZodTypeAny; contentType?: string; description?: string };
  responses: Record<string, { schema?: ZodTypeAny; description: string; contentType?: string }>;
  security?: Array<Record<string, string[]>>;
}

export interface OpenApiInfo {
  title: string;
  version: string;
  description?: string;
  contact?: { name?: string; email?: string; url?: string };
  license?: { name: string; url?: string };
}

export interface OpenApiServer {
  url: string;
  description?: string;
}

export interface SecurityScheme {
  type: "http" | "apiKey" | "oauth2" | "openIdConnect";
  scheme?: string;
  bearerFormat?: string;
  in?: "header" | "query" | "cookie";
  name?: string;
  description?: string;
}

export interface SpecOptions {
  info: OpenApiInfo;
  servers?: OpenApiServer[];
  securitySchemes?: Record<string, SecurityScheme>;
  components?: Record<string, z.ZodTypeAny>;
}
