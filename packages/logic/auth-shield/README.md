# @module-library/auth-shield

JWT + refresh-token authentication strategy with role-based access control (RBAC). Drop-in for any Node.js / Bun backend.

## Features

- Access token + refresh token pair generation
- Configurable expiry on both tokens
- RBAC: attach roles/permissions to the token payload
- Token verification with typed return values
- bcrypt password hashing helpers

## Install

```bash
npm install @module-library/auth-shield
# or
bun add @module-library/auth-shield
```

## Quick Start

```ts
import { AuthShield } from "@module-library/auth-shield";

const auth = new AuthShield({
  accessSecret: process.env.JWT_ACCESS_SECRET!,
  refreshSecret: process.env.JWT_REFRESH_SECRET!,
  accessExpiresIn: "15m",
  refreshExpiresIn: "7d",
});

// Sign in
const { accessToken, refreshToken } = auth.issueTokens({
  userId: "usr_123",
  roles: ["admin"],
});

// Verify
const payload = auth.verifyAccess(accessToken);
// => { userId: "usr_123", roles: ["admin"], iat: ..., exp: ... }

// Refresh
const { accessToken: newAccess } = auth.refresh(refreshToken);

// Password helpers
const hash = await auth.hashPassword("my-password");
const valid = await auth.comparePassword("my-password", hash); // true
```

## API

### `new AuthShield(config)`

| Option | Type | Default |
|---|---|---|
| `accessSecret` | `string` | **required** |
| `refreshSecret` | `string` | **required** |
| `accessExpiresIn` | `string` | `"15m"` |
| `refreshExpiresIn` | `string` | `"7d"` |

### Methods

- **`issueTokens(payload)`** — returns `{ accessToken, refreshToken }`
- **`verifyAccess(token)`** — returns decoded payload or throws
- **`verifyRefresh(token)`** — returns decoded payload or throws
- **`refresh(refreshToken)`** — returns new `{ accessToken }`
- **`hashPassword(plain)`** — async, returns bcrypt hash
- **`comparePassword(plain, hash)`** — async, returns boolean
