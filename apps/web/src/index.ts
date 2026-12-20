import Fastify from "fastify";
import { publicEnv } from "@workspace/config/origins";
import { web } from "./service.js";
import { httpOptions, listenOptions, shutdown } from "@workspace/http";

const app = Fastify(httpOptions);
const { settings } = web(app, publicEnv());
await app.listen(listenOptions(settings));
shutdown(app, settings);
