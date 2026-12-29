import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { potato } from "./auth.ts";
import { demoEngine } from "./demo.ts";
import { makeEngine } from "./engine.ts";
import { Store } from "./store.ts";

const demo = process.env.DEMO === "1";
const port = Number(process.env.PORT ?? 3000);
const hostname = process.env.HOST ?? "127.0.0.1";
const { POTATO_CLIENT_ID: clientId, POTATO_CLIENT_SECRET: clientSecret } = process.env;
const auth = clientId && clientSecret
  ? potato({ issuer: process.env.POTATO_ISSUER ?? "https://potato.coditas.org", clientId, clientSecret, publicUrl: process.env.LAB_URL ?? `http://localhost:${port}` })
  : undefined;
if (!auth && process.env.NODE_ENV === "production") throw new Error("Set POTATO_CLIENT_ID and POTATO_CLIENT_SECRET: without sign-in anyone could spend your API credits.");
const app = createApp(new Store(process.env.DB_PATH ?? "data/app.db"), demo ? demoEngine : makeEngine(), { demo, auth });
if (!demo) {
  const missing = ["LLM_BASE_URL", "LLM_MODEL", "LLM_API_KEY", "TAVILY_API_KEY"].filter((k) => !process.env[k]);
  if (missing.length) console.warn(`Searches will fail until these are set in .env: ${missing.join(", ")}`);
}
serve({ fetch: app.fetch, port, hostname }, () => console.log(`Portfolio builder${demo ? " (demo, made-up data)" : ""}: http://${hostname}:${port}`));
