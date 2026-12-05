import { config } from "dotenv";

import { buildApp } from "./app.js";
import { loadEnv } from "./env.js";

config({ path: [".env", "../../.env"], quiet: true });

const env = loadEnv();
const app = await buildApp(env);

const shutdown = async (signal: string) => {
  app.log.info({ signal }, "Shutting down");
  await app.close();
  process.exit(0);
};

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void shutdown(signal);
  });
}

try {
  await app.listen({ host: env.HOST, port: env.PORT });
} catch (error) {
  app.log.error(error, "Failed to start API");
  process.exit(1);
}
