import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { serveStatic } from "@hono/node-server/serve-static";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import OpenAI from "openai";
import type { AppEnv, Auth } from "./auth.ts";
import type { Engine } from "./engine.ts";
import { SetupError } from "./llm.ts";
import { photoUrl } from "./places.ts";
import { renderSite } from "./render.ts";
import { Input, Profile } from "./schema.ts";
import type { Project, Store } from "./store.ts";
import { TavilyAccountError } from "./tavily.ts";

const SITE_CSP = "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https://*.googleusercontent.com; frame-src https://www.google.com https://maps.google.com; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
const APP_CSP = "default-src 'self'; img-src 'self' data: https://*.googleusercontent.com; frame-ancestors 'none'; base-uri 'none'";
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

export function createApp(store: Store, engine: Engine, { demo = false, auth }: { demo?: boolean; auth?: Auth } = {}) {
  const app = new Hono<AppEnv>();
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
    console.error(e); return c.json({ error: "Something went wrong on our side." }, 500); });
  app.get("/health", (c) => c.json({ ok: true }));
  if (auth) {
    auth.addRoutes(app);
    // Everything that costs money or shows drafts needs a sign-in. Published sites are for everyone.
    app.use(async (c, next) => {
      if (c.req.path.startsWith("/s/")) return next();
      const user = await auth.user(c);
      if (user) { c.set("user", user); return next(); }
      return c.req.path === "/" ? c.redirect("/auth/login") : c.json({ error: "Please sign in again." }, 401);
    });
  }
  /** The project in the address, if it belongs to the person asking. */
  const own = (c: Context) => {
    const p = store.get(c.req.param("id")!);
    return p && (!p.owner || p.owner === c.get("user")) ? p : null;
  };
  app.use("/api/*", bodyLimit({ maxSize: 25_000_000, onError: (c) => c.json({ error: "Those photos are too large." }, 413) }));
  app.use(async (c, next) => {
    await next();
    c.header("x-content-type-options", "nosniff");
    c.header("referrer-policy", "no-referrer");
    if (!c.res.headers.has("content-security-policy")) c.header("content-security-policy", APP_CSP);
  });

  const files: Record<string, [string, string]> = { "/": ["index.html", "text/html"], "/app.js": ["app.js", "text/javascript"], "/app.css": ["app.css", "text/css"], "/tiles.js": ["tiles.js", "text/javascript"], "/tiles.css": ["tiles.css", "text/css"] };
  for (const [path, [file, type]] of Object.entries(files)) {
    app.get(path, async (c) => c.body(await readFile(new URL(`../public/${file}`, import.meta.url)), 200, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-cache" }));
  }
  for (const folder of ["/help/*", "/fonts/*"]) app.use(folder, serveStatic({ root: fileURLToPath(new URL("../public", import.meta.url)) })); // sends video in parts, which Safari needs
  app.get("/api/config", (c) => c.json({ demo, user: c.get("user") ?? null }));

  app.post("/api/projects", async (c) => {
    const input = Input.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: "Please enter a name, and check that any links start with https://" }, 400);
    if (jobs >= MAX_JOBS) return busy(c);
    const p: Project = { id: randomBytes(16).toString("hex"), owner: c.get("user") ?? "", status: "searching", input: input.data, steps: [], candidates: [], profile: null, error: null, slug: null };
    start(p, async (step) => ({ candidates: await engine.identify(p.input, step), status: "choosing" }));
    return c.json({ id: p.id }, 201);
  });

  app.get("/api/projects/:id", (c) => { const p = own(c); return p ? c.json(p) : c.json({ error: "Not found" }, 404); });

  app.post("/api/projects/:id/choose", async (c) => {
    const { index } = await body(c); // read first, so a double click cannot start two builds
    const p = own(c);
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
    const p = own(c);
    if (!p?.profile) return c.json({ error: "Not found" }, 404);
    const profile = Profile.safeParse(await c.req.json().catch(() => null));
    if (!profile.success) return c.json({ error: `Please check: ${profile.error.issues[0]?.path.join(" ")}` }, 400);
    store.save({ ...p, profile: { ...profile.data, placeId: p.profile.placeId ?? null } }); // the listing itself cannot be swapped
    return c.json({ ok: true });
  });

  const page = (c: Context, body: string) => { c.header("content-security-policy", SITE_CSP); return c.html(body); };
  app.get("/api/projects/:id/preview", (c) => { const p = own(c); return p?.profile ? page(c, renderSite(p.profile, "photo/")) : c.notFound(); });
  const BLANK = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
  /** Sends the browser to the owner's photo on Google, or a clear pixel if it is gone. */
  const photo = async (c: Context, p: Project | null) => {
    const url = p?.profile?.placeId ? await photoUrl(p.profile.placeId, Number(c.req.param("n"))).catch((e) => { console.error("[places]", e); return null; }) : null;
    c.header("cache-control", "no-store");
    return url ? c.redirect(url) : c.body(BLANK, 200, { "content-type": "image/gif" });
  };
  app.get("/api/projects/:id/photo/:n{[01]}", (c) => photo(c, own(c)));
  app.get("/s/:slug/photo/:n{[01]}", (c) => photo(c, store.published(c.req.param("slug"))));
  app.get("/api/projects/:id/download", (c) => {
    const p = own(c);
    if (!p?.profile) return c.notFound();
    c.header("content-disposition", 'attachment; filename="index.html"');
    return page(c, renderSite(p.profile));
  });

  app.post("/api/projects/:id/publish", async (c) => {
    const p = own(c);
    if (!p?.profile) return c.json({ error: "Not found" }, 404);
    const { consent } = await body(c);
    if (consent !== true) return c.json({ error: "Please confirm this is you, or that you have permission." }, 400);
    const slug = store.publish(p, (address) => renderSite(p.profile!, `/s/${encodeURIComponent(address)}/photo/`));
    store.save({ ...p, slug });
    return c.json({ url: `/s/${encodeURIComponent(slug)}` });
  });
  app.post("/api/projects/:id/unpublish", (c) => {
    const p = own(c);
    if (!p) return c.json({ error: "Not found" }, 404);
    store.unpublish(p.id);
    store.save({ ...p, slug: null });
    return c.json({ ok: true });
  });
  app.delete("/api/projects/:id", (c) => { const p = own(c); if (p) store.delete(p.id); return c.json({ ok: true }); });
  app.get("/s/:slug", (c) => { const site = store.site(c.req.param("slug")); return site ? page(c, site) : c.notFound(); });
  return app;
}
