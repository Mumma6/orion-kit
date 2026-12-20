import { publicEnv } from "@workspace/config/origins";
import { web } from "./service.js";
import { listenOptions, shutdown } from "@workspace/http";

const { app, settings } = web(publicEnv());
await app.listen(listenOptions(settings));
shutdown(app, settings);
