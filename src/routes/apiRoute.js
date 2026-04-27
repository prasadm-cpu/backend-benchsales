import express from "express";
import { AuthenticateReq } from "../middlewares/authReq.middleware.js";
import { uploadFile } from "../middlewares/multer.middleware.js";
import { verifyQBWebhookReq } from "../middlewares/webhook.middleware.js";
import {
  getAllEmployees,
  handleDelete,
  handleGet,
  handlePatch,
  handlePost,
} from "../controllers/apiController.js";
import {
  handleFlexGet,
  handleFlexPost,
  handleFlexDelete,
  handleFlexPatch,
} from "../controllers/apiFlexController.js";
import { handleGetEmployeesByIds } from "../controllers/apiController.js";

const router = express.Router();

router.route(["/callback-gmail"]).get(handleFlexGet);
router.route(["/callback-outlook"]).get(handleFlexGet);
router.use(AuthenticateReq);

router
  .route([
    "/server-logs",
    "/server-tasks/:source",
    "/:source(gmail|apollo|outlook)/:entity",
    "/dropdown/:source",
    "/integrations/:source",
    "/algorithm/:source",
    "/bulk-save-jobs/add",
    "/bulk-save-companies/add",
    "/search/:collection",
    "/new-job/add",
    "/settings",
    "/assign-access",
    "/content/: source",
    "/get-mails/:source",
    "/click2call",
    "/download/:source",
  ])
  .get(handleFlexGet)
  .post(handleFlexPost)
  .delete(handleFlexDelete);

router
  .route("/reply/:source")
  .get(handleFlexGet)
  .delete(handleFlexDelete)
  .post(uploadFile, handleFlexPost);
router
  .route("/userrefs/:action")
  .post(handleFlexPost)
  .get(handleFlexGet)
  .patch(handleFlexPatch);
router
  .route("/:collection/*")
  .get(handleGet)
  .post(uploadFile, handlePost)
  .patch(uploadFile, handlePatch)
  .delete(handleDelete);

export default router;
