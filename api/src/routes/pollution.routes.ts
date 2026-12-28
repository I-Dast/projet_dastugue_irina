import { Application, Router } from "express";
import requireUser from "../middleware/require-user";
import pollutionController from "../controllers/pollution.controllers";

export default (app: Application): void => {
  const router = Router();

  // Route GET /api/pollutions
  router.get("/", requireUser, pollutionController.getAll);

  // Route GET /api/pollutions/:id
  router.get("/:id", requireUser, pollutionController.getById);

  // Route POST /api/pollutions : crée une déclaration et laisse PostgreSQL générer son identifiant.
  router.post("/", requireUser, pollutionController.create);

  // Route PUT /api/pollutions/:id : remplace les données de la déclaration ciblée.
  router.put("/:id", requireUser, pollutionController.update);

  // Route DELETE /api/pollutions/:id : supprime la déclaration ciblée.
  router.delete("/:id", requireUser, pollutionController.remove);

  // Exposition sous /api/pollutions et /api/pollution (singulier et pluriel)
  app.use("/api/pollutions", router);
  app.use("/api/pollution", router);
};
