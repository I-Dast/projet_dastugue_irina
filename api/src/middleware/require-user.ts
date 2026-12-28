import { NextFunction, Request, Response } from "express";
import db from "../models";
import { verifyAccessToken } from "../controllers/token-auth";

declare global {
  namespace Express {
    interface Locals {
      userId: number;
    }
  }
}

export default async function requireUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authorization = req.get("authorization");
  const match = authorization && /^Bearer ([^\s]+)$/.exec(authorization);
  const userId = match ? verifyAccessToken(match[1]) : null;
  if (userId === null) {
    res.status(401).json({ message: "Authentification requise." });
    return;
  }

  try {
    const user = await db.users.findByPk(userId);
    if (!user) {
      res.status(401).json({ message: "Cette session utilisateur n'est plus valide." });
      return;
    }

    res.locals.userId = userId;
    next();
  } catch (error: unknown) {
    console.error("Erreur lors de la vérification de la session utilisateur :", error);
    res.status(500).json({ message: "Impossible de vérifier la session utilisateur." });
  }
}
