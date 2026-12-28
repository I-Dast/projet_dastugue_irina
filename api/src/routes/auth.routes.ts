import { Application, Router } from "express";
import userController from "../controllers/user.controllers";

// Conserve l'URL utilisée par le frontend et expose aussi celle demandée par le TP.
export default (app: Application): void => {
  const router = Router();

  router.post("/login", userController.authenticateByEmail);
  router.post("/", userController.authenticate);
  app.use("/api/auth", router);
  app.use("/api/utilisateur/login", router);
};
