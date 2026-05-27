# zod-openapi-bridge

Turn Zod schemas into a valid **OpenAPI 3.1** spec — programmatically, or via a CLI. No decorators, no proprietary builders to learn beyond a thin route DSL.

## Install

```bash
npm install
npm run build
```

Peer dep: `zod >= 3.22`.

## Why

You already write Zod schemas at the boundary of your API. Re-typing them in YAML for Swagger is duplication you don't want. This bridge:

- Walks every Zod type (`string`, `number`, `enum`, `union`, `object`, `discriminatedUnion`, `intersection`, `nullable`, `default`, `record`, `tuple`, `lazy`, `branded`, `pipeline`, …)
- Emits OpenAPI 3.1 compatible JSON Schema
- Lets you describe routes with a small fluent builder
- Ships a CLI to compile a routes module to `openapi.json` or `openapi.yaml`

## Programmatic use

```ts
import { z } from "zod";
import { OpenApiBuilder } from "@module-library/zod-openapi-bridge";

const User = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: z.enum(["admin", "member"]),
  createdAt: z.string().datetime(),
});

const CreateUserBody = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export default new OpenApiBuilder({
  info: { title: "Users API", version: "1.0.0" },
  servers: [{ url: "https://api.example.com" }],
  components: { User },
  securitySchemes: {
    bearer: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
  },
})
  .get("/users/{id}", {
    summary: "Fetch a user",
    tags: ["users"],
    params: [{ name: "id", in: "path", schema: z.string().uuid() }],
    security: [{ bearer: [] }],
    responses: {
      "200": { schema: User, description: "OK" },
      "404": { description: "Not found" },
    },
  })
  .post("/users", {
    summary: "Create a user",
    tags: ["users"],
    body: { schema: CreateUserBody },
    responses: {
      "201": { schema: User, description: "Created" },
      "400": { description: "Validation error" },
    },
  });
```

## CLI

```bash
npx zod-openapi-bridge src/routes.ts -o public/openapi.json
npx zod-openapi-bridge src/routes.ts --format yaml -o openapi.yaml
npx zod-openapi-bridge src/routes.ts --export apiSpec -o openapi.json
```

The input file must export (default or named) one of:
- an `OpenApiBuilder` instance
- a plain OpenAPI spec object
- a function returning one of the above

## Just the converter

If you want raw JSON Schema without the route DSL:

```ts
import { zodToJsonSchema, createContext } from "@module-library/zod-openapi-bridge";

const ctx = createContext();
const schema = zodToJsonSchema(z.object({ name: z.string() }), ctx);
```

## Supported Zod types

`ZodString` (with `min`/`max`/`regex`/`email`/`url`/`uuid`/`datetime`), `ZodNumber` (int/min/max), `ZodBigInt`, `ZodBoolean`, `ZodDate`, `ZodLiteral`, `ZodEnum`, `ZodNativeEnum`, `ZodArray`, `ZodObject` (with `strict`/`catchall`), `ZodUnion`, `ZodDiscriminatedUnion`, `ZodIntersection`, `ZodOptional`, `ZodNullable`, `ZodDefault`, `ZodRecord`, `ZodTuple`, `ZodAny`, `ZodUnknown`, `ZodNull`, `ZodEffects`, `ZodLazy`, `ZodBranded`, `ZodReadonly`, `ZodPipeline`.

Components defined in `SpecOptions.components` are emitted under `#/components/schemas/<Name>` and referenced via `$ref` everywhere they appear.

## License

MIT
