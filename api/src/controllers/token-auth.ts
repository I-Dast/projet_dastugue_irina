import jwt from "jsonwebtoken";
import { config } from "../config";

const TOKEN_LIFETIME = "8h";

export function createAccessToken(userId: number): string {
  return jwt.sign({ sub: userId }, config.authTokenSecret, {
    algorithm: "HS256",
    expiresIn: TOKEN_LIFETIME
  });
}

export function verifyAccessToken(token: string): number | null {
  try {
    const claims = jwt.verify(token, config.authTokenSecret, {
      algorithms: ["HS256"]
    });
    if (typeof claims === "string" || typeof claims.sub !== "number" || !Number.isSafeInteger(claims.sub)) {
      return null;
    }

    if (typeof claims.exp !== "number" || !Number.isSafeInteger(claims.exp)) {
      return null;
    }

    return claims.sub;
  } catch (error: unknown) {
    if (error instanceof jwt.JsonWebTokenError) {
      return null;
    }

    throw error;
  }
}
