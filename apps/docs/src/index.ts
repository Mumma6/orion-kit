import { publicEnv } from "@workspace/config/origins";
import { docs } from "./service.js";
import { listenOptions, shutdown } from "@workspace/http";

const { app, settings } = docs(publicEnv());
await app.listen(listenOptions(settings));
shutdown(app, settings);
