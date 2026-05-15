import jwt, { SignOptions, JwtPayload } from "jsonwebtoken";
import bcrypt from "bcryptjs";

export interface AuthShieldConfig {
  accessSecret: string;
  refreshSecret: string;
  accessExpiresIn?: string;
  refreshExpiresIn?: string;
}

export interface TokenPayload extends JwtPayload {
  userId: string;
  roles?: string[];
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export class AuthShield {
  private readonly cfg: Required<AuthShieldConfig>;

  constructor(config: AuthShieldConfig) {
    this.cfg = {
      accessExpiresIn: "15m",
      refreshExpiresIn: "7d",
      ...config,
    };
  }

  issueTokens(payload: Omit<TokenPayload, "iat" | "exp">): TokenPair {
    const base = { userId: payload.userId, roles: payload.roles ?? [] };
    const accessToken = jwt.sign(base, this.cfg.accessSecret, {
      expiresIn: this.cfg.accessExpiresIn,
    } as SignOptions);
    const refreshToken = jwt.sign(base, this.cfg.refreshSecret, {
      expiresIn: this.cfg.refreshExpiresIn,
    } as SignOptions);
    return { accessToken, refreshToken };
  }

  verifyAccess(token: string): TokenPayload {
    return jwt.verify(token, this.cfg.accessSecret) as TokenPayload;
  }

  verifyRefresh(token: string): TokenPayload {
    return jwt.verify(token, this.cfg.refreshSecret) as TokenPayload;
  }

  refresh(refreshToken: string): Pick<TokenPair, "accessToken"> {
    const { userId, roles } = this.verifyRefresh(refreshToken);
    const accessToken = jwt.sign({ userId, roles }, this.cfg.accessSecret, {
      expiresIn: this.cfg.accessExpiresIn,
    } as SignOptions);
    return { accessToken };
  }

  async hashPassword(plain: string, rounds = 12): Promise<string> {
    return bcrypt.hash(plain, rounds);
  }

  async comparePassword(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }
}

export function hasRole(payload: TokenPayload, role: string): boolean {
  return payload.roles?.includes(role) ?? false;
}
