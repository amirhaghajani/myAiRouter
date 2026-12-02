import { config } from "@ai-router/core/config";
import { buildApp } from "./app";

const app = await buildApp();
await app.listen({ port: config.USER_PORT, host: "0.0.0.0" });
console.log(`User site: http://localhost:${config.USER_PORT}`);