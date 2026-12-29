import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { type Context, Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import OpenAI from "openai";
import type { Engine } from "./engine.ts";
import { SetupError } from "./llm.ts";
import { renderSite } from "./render.ts";
import { Input, Profile } from "./schema.ts";
import type { Project, Store } from "./store.ts";
import { TavilyAccountError } from "./tavily.ts";

const SITE_CSP = "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
const APP_CSP = "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'";
const MAX_JOBS = 3;
const body = async (c: Context): Promise<Record<string, unknown>> => ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;

function friendly(e: unknown): string {
  if (e instanceof TavilyAccountError) return "Web search is not working because of a problem with the Tavily key or plan. Whoever runs this server needs to check it.";
  if (e instanceof SetupError || e instanceof OpenAI.AuthenticationError || (e instanceof OpenAI.APIError && /api.?key/i.test(e.message))) return "The builder is not connected to an AI model yet. Whoever runs this server needs to check the LLM settings.";
  // A refusal is final: it is not retried or passed to the backup model.
  if (e instanceof OpenAI.APIError && /safety/i.test(e.message)) return "The AI provider's safety check declined this search. Try again with more detail, such as your city or your own links.";
  if (e instanceof OpenAI.NotFoundError) return "The AI model named in the settings was not found. Whoever runs this server needs to check it.";
  if (e instanceof OpenAI.RateLimitError || (e instanceof OpenAI.APIError && e.status === 402)) return "The AI model's usage limit has been reached. Please try again later.";
  if (e instanceof OpenAI.APIConnectionError) return "We could not reach the AI model. Please try again.";
  return "Something went wrong on our side. Please try again.";
}

export function createApp(store: Store, engine: Engine, { demo = false, password = "" } = {}) {
  const app = new Hono();
  let jobs = 0;

  /** Runs research in the background; the page polls for progress. */
  function start(p: Project, work: (step: (s: string) => void) => Promise<Partial<Project>>) {
    jobs++;
    store.save(p);
    const alive = () => store.get(p.id) !== null; // the visitor may delete it mid-way
    const step = (s: string) => { if (p.steps.at(-1) !== s) { p.steps.push(s); if (alive()) store.save(p); } };
    work(step)
      .then((done) => Object.assign(p, done))
      .catch((e) => { console.error(`[project ${p.id.slice(0, 6)}]`, e); Object.assign(p, { status: "failed", error: friendly(e) }); })
      .finally(() => { jobs--; if (alive()) store.save(p); });
  }
  const busy = (c: Context) => c.json({ error: "We are building several sites right now. Please try again in a few minutes." }, 429);

  app.onError((e, c) => {
    if (e instanceof HTTPException) return e.getResponse(); // such as "password needed"
    console.error(e); return c.json({ error: "Something went wrong on our side." }, 500); });
  app.get("/health", (c) => c.json({ ok: true }));
  if (password) {
    // Everything that costs money or shows drafts needs the password. Published sites are for everyone.
    const digest = (v: string) => createHash("sha256").update(v).digest();
    const gate = basicAuth({ realm: "Portfolio builder", verifyUser: (_name, given) => timingSafeEqual(digest(given), digest(password)) });
    app.use((c, next) => (c.req.path.startsWith("/s/") ? next() : gate(c, next)));
  }
  app.use("/api/*", bodyLimit({ maxSize: 25_000_000, onError: (c) => c.json({ error: "Those photos are too large." }, 413) }));
  app.use(async (c, next) => {
    await next();
    c.header("x-content-type-options", "nosniff");
    c.header("referrer-policy", "no-referrer");
    if (!c.res.headers.has("content-security-policy")) c.header("content-security-policy", APP_CSP);
  });

  const files: Record<string, [string, string]> = { "/": ["index.html", "text/html"], "/app.js": ["app.js", "text/javascript"], "/app.css": ["app.css", "text/css"] };
  for (const [path, [file, type]] of Object.entries(files)) {
    app.get(path, async (c) => c.body(await readFile(new URL(`../public/${file}`, import.meta.url)), 200, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-cache" }));
  }
  app.get("/api/config", (c) => c.json({ demo }));

  app.post("/api/projects", async (c) => {
    const input = Input.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: "Please enter a name, and check that any links start with https://" }, 400);
    if (jobs >= MAX_JOBS) return busy(c);
    const p: Project = { id: randomBytes(16).toString("hex"), status: "searching", input: input.data, steps: [], candidates: [], profile: null, error: null, slug: null };
    start(p, async (step) => ({ candidates: await engine.identify(p.input, step), status: "choosing" }));
    return c.json({ id: p.id }, 201);
  });

  // The long random id in the address is what grants access to a project.
  app.get("/api/projects/:id", (c) => { const p = store.get(c.req.param("id")); return p ? c.json(p) : c.json({ error: "Not found" }, 404); });

  app.post("/api/projects/:id/choose", async (c) => {
    const { index } = await body(c); // read first, so a double click cannot start two builds
    const p = store.get(c.req.param("id"));
    if (!p) return c.json({ error: "Not found" }, 404);
    if (p.status !== "choosing") return c.json({ error: "This step is already done." }, 409);
    if (index !== null && !(typeof index === "number" && p.candidates[index])) return c.json({ error: "Pick one of the options." }, 400);
    if (jobs >= MAX_JOBS) return busy(c);
    const candidate = index === null ? null : p.candidates[index]!;
    Object.assign(p, { status: "building", steps: [] });
    start(p, async (step) => ({ profile: await engine.build(p.input, candidate, step), status: "ready" }));
    return c.json({ ok: true });
  });

  app.put("/api/projects/:id/profile", async (c) => {
    const p = store.get(c.req.param("id"));
    if (!p?.profile) return c.json({ error: "Not found" }, 404);
    const profile = Profile.safeParse(await c.req.json().catch(() => null));
    if (!profile.success) return c.json({ error: `Please check: ${profile.error.issues[0]?.path.join(" ")}` }, 400);
    store.save({ ...p, profile: profile.data });
    return c.json({ ok: true });
  });

  const page = (c: Context, body: string) => { c.header("content-security-policy", SITE_CSP); return c.html(body); };
  app.get("/api/projects/:id/preview", (c) => { const p = store.get(c.req.param("id")); return p?.profile ? page(c, renderSite(p.profile)) : c.notFound(); });
  app.get("/api/projects/:id/download", (c) => {
    const p = store.get(c.req.param("id"));
    if (!p?.profile) return c.notFound();
    c.header("content-disposition", 'attachment; filename="index.html"');
    return page(c, renderSite(p.profile));
  });

  app.post("/api/projects/:id/publish", async (c) => {
    const p = store.get(c.req.param("id"));
    if (!p?.profile) return c.json({ error: "Not found" }, 404);
    const { consent } = await body(c);
    if (consent !== true) return c.json({ error: "Please confirm this is you, or that you have permission." }, 400);
    const slug = store.publish(p, renderSite(p.profile));
    store.save({ ...p, slug });
    return c.json({ url: `/s/${encodeURIComponent(slug)}` });
  });
  app.post("/api/projects/:id/unpublish", (c) => {
    const p = store.get(c.req.param("id"));
    if (!p) return c.json({ error: "Not found" }, 404);
    store.unpublish(p.id);
    store.save({ ...p, slug: null });
    return c.json({ ok: true });
  });
  app.delete("/api/projects/:id", (c) => { store.delete(c.req.param("id")); return c.json({ ok: true }); });
  app.get("/s/:slug", (c) => { const site = store.site(c.req.param("slug")); return site ? page(c, site) : c.notFound(); });
  return app;
}
