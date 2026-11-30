import { Application, Router } from "express";
import userController from "../controllers/user.controllers";
import requireAdmin from "../middleware/require-admin";
import requireUser from "../middleware/require-user";

// Expose la création de comptes à l'adresse demandée par le sujet.
export default (app: Application): void => {
  const router = Router();

  // La création est publique ; consulter et supprimer les comptes est réservé à l'administration.
  router.get("/", requireAdmin, userController.getAll);
  router.post("/", userController.create);
  router.patch("/me", requireUser, userController.updateCurrent);
  router.patch("/me/password", requireUser, userController.changePassword);
  router.delete("/:id", requireAdmin, userController.remove);
  app.use("/api/users", router);
};
