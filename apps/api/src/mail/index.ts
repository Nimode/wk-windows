import { apiRouter } from "../openapi";
import { mailAccountRoutes } from "./routes/account-routes";
import { mailMessageRoutes } from "./routes/message-routes";
import { mailSettingsRoutes } from "./routes/settings-routes";

// User-scoped, not workspace-scoped: every query filters on the caller.
const mail = apiRouter()
  .route("/", mailAccountRoutes)
  .route("/", mailMessageRoutes)
  .route("/", mailSettingsRoutes);

export default mail;
