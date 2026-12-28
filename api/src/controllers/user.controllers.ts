import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { Request, Response } from "express";
import { UniqueConstraintError } from "sequelize";
import { config } from "../config";
import db from "../models";
import type { UserInstance } from "../models/users.model";
import { createAccessToken } from "./token-auth";

const Users = db.users;

// Le formulaire Angular envoie ces champs lors d'une inscription.
interface UserSignupRequest {
  login: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  password: string;
}

interface UserCredentials {
  login: string;
  password: string;
}

interface EmailCredentials {
  email: string;
  password: string;
}

interface PasswordChangeRequest {
  currentPassword: string;
  newPassword: string;
}

type EditableUserField = "nom" | "prenom" | "email" | "telephone";
type UserProfileUpdate = Partial<Record<EditableUserField, string>>;

// Liste les comptes sans jamais inclure les hashes de mots de passe dans la réponse.
export const getAll = async (_req: Request, res: Response): Promise<void> => {
  try {
    const users = await Users.findAll({
      attributes: { exclude: ["passwordHash"] },
      order: [["id", "ASC"]]
    });

    res.status(200).json(users);
  } catch (error: unknown) {
    // L'erreur détaillée reste dans les logs serveur ; le client reçoit un message générique.
    console.error("Erreur lors de la récupération des utilisateurs :", error);
    res.status(500).json({ message: "Impossible de récupérer les utilisateurs." });
  }
};

// Crée un compte après validation des champs et hachage du mot de passe.
export const create = async (req: Request, res: Response): Promise<void> => {
  const signup = parseSignupRequest(req.body);
  if (!signup) {
    res.status(400).json({ message: "Les informations d'inscription sont invalides." });
    return;
  }

  try {
    const passwordHash = await hashPassword(signup.password);
    const user = await Users.create({
      login: signup.login.trim(),
      nom: signup.nom.trim(),
      prenom: signup.prenom.trim(),
      email: signup.email.trim().toLowerCase(),
      telephone: signup.telephone.trim(),
      passwordHash,
      isAdmin: false
    });

    res.status(201).json(toPublicUser(user));
  } catch (error: unknown) {
    if (error instanceof UniqueConstraintError) {
      res.status(409).json({
        message: "Ce login ou cette adresse email est déjà utilisé."
      });
      return;
    }

    // L'erreur détaillée reste dans les logs serveur ; le client reçoit un message générique.
    console.error("Erreur lors de la création d'un utilisateur :", error);
    res.status(500).json({ message: "Impossible de créer l'utilisateur." });
  }
};

// Authentifie un compte et délivre un jeton de session signé.
export const authenticate = async (req: Request, res: Response): Promise<void> => {
  const credentials = parseCredentials(req.body);
  if (!credentials) {
    res.status(400).json({ message: "Le login et le mot de passe sont obligatoires." });
    return;
  }

  await authenticateUser({ login: credentials.login }, credentials.password, res, false);
};

// Authentifie par adresse email et renvoie la réponse { accessToken, user } du TP.
export const authenticateByEmail = async (req: Request, res: Response): Promise<void> => {
  const credentials = parseEmailCredentials(req.body);
  if (!credentials) {
    res.status(400).json({ message: "L'adresse email et le mot de passe sont obligatoires." });
    return;
  }

  await authenticateUser(
    { email: credentials.email.toLowerCase() },
    credentials.password,
    res,
    true
  );
};

async function authenticateUser(
  identity: { login: string } | { email: string },
  password: string,
  res: Response,
  nestedUser: boolean
): Promise<void> {
  try {
    const user = await Users.findOne({ where: identity });
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      res.status(401).json({ message: "Email/login ou mot de passe incorrect." });
      return;
    }

    const publicUser = toPublicUser(user);
    const accessToken = createAccessToken(user.id);
    res.set("Authorization", `Bearer ${accessToken}`);
    res.status(200).json(nestedUser
      ? { accessToken, user: publicUser }
      : { ...publicUser, accessToken });
  } catch (error: unknown) {
    // L'erreur détaillée reste dans les logs serveur ; le client reçoit un message générique.
    console.error("Erreur lors de l'authentification d'un utilisateur :", error);
    res.status(500).json({ message: "Impossible de vérifier les identifiants." });
  }
}

export const ensureAdminAccount = async (): Promise<void> => {
  const { adminLogin, adminPassword } = config;
  if (!adminLogin && !adminPassword) {
    console.warn("Compte administrateur non configuré (ADMIN_LOGIN/ADMIN_PASSWORD).");
    return;
  }
  if (
    !adminLogin ||
    !adminPassword ||
    adminLogin.trim().length < 3 ||
    adminPassword.length < 8
  ) {
    throw new Error(
      "ADMIN_LOGIN et ADMIN_PASSWORD valides sont requis pour créer le compte administrateur."
    );
  }

  const login = adminLogin.trim();
  const passwordHash = await hashPassword(adminPassword);
  const existingAdmin = await Users.findOne({ where: { login } });
  if (existingAdmin) {
    if (!existingAdmin.isAdmin) {
      throw new Error(
        "ADMIN_LOGIN est déjà utilisé par un compte non administrateur. Choisissez un autre identifiant."
      );
    }
    await existingAdmin.update({ passwordHash });
    return;
  }

  await Users.create({
    login,
    nom: "Administrateur",
    prenom: "Compte",
    email: `admin+${login.toLowerCase()}@localhost.invalid`,
    telephone: "",
    passwordHash,
    isAdmin: true
  });
};

// Supprime un compte après vérification de son identifiant.
export const remove = async (req: Request, res: Response): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ message: "L'identifiant utilisateur est invalide." });
    return;
  }

  try {
    const user = await Users.findByPk(id);
    if (!user) {
      res.status(404).json({ message: `Aucun utilisateur trouvé avec l'id=${id}.` });
      return;
    }
    if (user.isAdmin) {
      res.status(403).json({
        message: "Un compte administrateur ne peut pas être supprimé ici."
      });
      return;
    }

    await user.destroy();
    res.status(204).send();
  } catch (error: unknown) {
    // L'erreur détaillée reste dans les logs serveur ; le client reçoit un message générique.
    console.error(`Erreur lors de la suppression de l'utilisateur id=${id} :`, error);
    res.status(500).json({ message: "Impossible de supprimer l'utilisateur." });
  }
};

// Modifie uniquement le profil associé au jeton présenté par l'utilisateur.
export const updateCurrent = async (req: Request, res: Response): Promise<void> => {
  const updates = parseUserProfileUpdate(req.body);
  if (!updates) {
    res.status(400).json({ message: "Les informations du profil sont invalides." });
    return;
  }

  try {
    const user = await Users.findByPk(res.locals.userId);
    if (!user) {
      res.status(404).json({ message: "Ce compte utilisateur n'existe plus." });
      return;
    }

    await user.update(updates);
    res.status(200).json(toPublicUser(user));
  } catch (error: unknown) {
    if (error instanceof UniqueConstraintError) {
      res.status(409).json({
        message: "Ce login ou cette adresse email est déjà utilisé."
      });
      return;
    }

    console.error("Erreur lors de la modification du profil utilisateur :", error);
    res.status(500).json({ message: "Impossible de modifier le profil utilisateur." });
  }
};

// Remplace le hash uniquement après vérification du mot de passe actuel.
export const changePassword = async (req: Request, res: Response): Promise<void> => {
  const passwordChange = parsePasswordChangeRequest(req.body);
  if (!passwordChange) {
    res.status(400).json({ message: "Le nouveau mot de passe doit contenir au moins 8 caractères." });
    return;
  }

  try {
    const user = await Users.findByPk(res.locals.userId);
    if (!user) {
      res.status(404).json({ message: "Ce compte utilisateur n'existe plus." });
      return;
    }

    if (!(await verifyPassword(passwordChange.currentPassword, user.passwordHash))) {
      res.status(401).json({ message: "Le mot de passe actuel est incorrect." });
      return;
    }

    await user.update({ passwordHash: await hashPassword(passwordChange.newPassword) });
    res.status(204).send();
  } catch (error: unknown) {
    console.error("Erreur lors de la modification du mot de passe :", error);
    res.status(500).json({ message: "Impossible de modifier le mot de passe." });
  }
};

// Vérifie le format et les champs obligatoires même si l'API est appelée sans passer par Angular.
function parseSignupRequest(value: unknown): UserSignupRequest | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const body = value as Record<string, unknown>;
  // Liste blanche : les champs personnels supprimés et tout champ inconnu sont ignorés.
  const fields = [
    "login",
    "nom",
    "prenom",
    "email",
    "telephone",
    "password"
  ] as const;

  const values = fields.map((field) => body[field]);
  if (
    !values.every(
      (field): field is string =>
        typeof field === "string" && field.trim().length > 0
    )
  ) {
    return null;
  }

  const [login, nom, prenom, email, telephone, password] = values;
  const signup: UserSignupRequest = {
    login,
    nom,
    prenom,
    email,
    telephone,
    password
  };

  if (
    signup.login.trim().length < 3 ||
    signup.password.length < 8 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signup.email.trim())
  ) {
    return null;
  }

  return signup;
}

// Liste blanche stricte pour empêcher la modification du mot de passe ou du rôle.
function parseUserProfileUpdate(value: unknown): UserProfileUpdate | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const body = value as Record<string, unknown>;
  const fields = Object.keys(body);
  const editableFields = new Set<EditableUserField>([
    "nom",
    "prenom",
    "email",
    "telephone"
  ]);
  if (fields.length === 0 || !fields.every((field) => editableFields.has(field as EditableUserField))) {
    return null;
  }

  const updates: UserProfileUpdate = {};
  for (const field of fields) {
    const rawValue = body[field];
    if (typeof rawValue !== "string") {
      return null;
    }

    const trimmedValue = rawValue.trim();
    if (field !== "telephone" && trimmedValue.length === 0) {
      return null;
    }

    switch (field) {
      case "nom":
        updates.nom = trimmedValue;
        break;
      case "prenom":
        updates.prenom = trimmedValue;
        break;
      case "email":
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedValue)) {
          return null;
        }
        updates.email = trimmedValue.toLowerCase();
        break;
      case "telephone":
        updates.telephone = trimmedValue;
        break;
      default:
        return null;
    }
  }

  return updates;
}

function parsePasswordChangeRequest(value: unknown): PasswordChangeRequest | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const body = value as Record<string, unknown>;
  if (
    Object.keys(body).length !== 2 ||
    typeof body.currentPassword !== "string" ||
    body.currentPassword.length === 0 ||
    typeof body.newPassword !== "string" ||
    body.newPassword.length < 8
  ) {
    return null;
  }

  return {
    currentPassword: body.currentPassword,
    newPassword: body.newPassword
  };
}

// Vérifie le format minimal des identifiants avant toute recherche en base.
function parseCredentials(value: unknown): UserCredentials | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const body = value as Record<string, unknown>;
  if (
    typeof body.login !== "string" ||
    body.login.trim().length === 0 ||
    typeof body.password !== "string" ||
    body.password.length === 0
  ) {
    return null;
  }

  return { login: body.login.trim(), password: body.password };
}

function parseEmailCredentials(value: unknown): EmailCredentials | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("email" in value) ||
    !("password" in value)
  ) {
    return null;
  }

  const body = value as Record<string, unknown>;
  if (
    typeof body.email !== "string" ||
    body.email.trim().length === 0 ||
    typeof body.password !== "string" ||
    body.password.length === 0
  ) {
    return null;
  }

  return { email: body.email.trim(), password: body.password };
}

// Scrypt dérive un hash coûteux à calculer à partir d'un sel aléatoire propre à chaque compte.
async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derivedKey = await derivePassword(password, salt);
  return `scrypt:${salt.toString("hex")}:${derivedKey.toString("hex")}`;
}

// Dérive la même taille de clé pour l'inscription et la vérification des identifiants.
function derivePassword(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(derivedKey);
    });
  });
}

// Vérifie le hash encodé sans comparer les octets avec une comparaison à temps variable.
async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [algorithm, saltHex, hashHex, ...extraParts] = storedHash.split(":");
  if (
    algorithm !== "scrypt" ||
    saltHex === undefined ||
    hashHex === undefined ||
    extraParts.length > 0 ||
    !/^[\da-f]{32}$/i.test(saltHex) ||
    !/^[\da-f]{128}$/i.test(hashHex)
  ) {
    return false;
  }

  const salt = Buffer.from(saltHex, "hex");
  const expectedHash = Buffer.from(hashHex, "hex");
  const actualHash = await derivePassword(password, salt);
  return timingSafeEqual(actualHash, expectedHash);
}

// Construit la réponse utilisateur sans inclure le hash stocké en base.
function toPublicUser(user: UserInstance) {
  return {
    id: user.id,
    login: user.login,
    nom: user.nom,
    prenom: user.prenom,
    email: user.email,
    telephone: user.telephone,
    isAdmin: user.isAdmin
  };
}

export default {
  create,
  getAll,
  remove,
  authenticate,
  authenticateByEmail,
  updateCurrent,
  changePassword,
  ensureAdminAccount
};
