import Fastify from "fastify";
import { publicEnv } from "@workspace/config/origins";
import { docs } from "./service.js";
import { httpOptions, listenOptions, shutdown } from "@workspace/http";

const app = Fastify(httpOptions);
const { settings } = docs(app, publicEnv());
await app.listen(listenOptions(settings));
shutdown(app, settings);
