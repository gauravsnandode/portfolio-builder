import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "../src/app.ts";
import type { Engine } from "../src/engine.ts";
import { ground } from "../src/ground.ts";
import { accentColors, contrast, renderSite } from "../src/render.ts";
import { Store } from "../src/store.ts";

const evil = `<img src=x onerror=alert(1)>"'</script>`;
const src = "https://a.example/x";
const profile = ground({
  displayName: "Dr. Asha Rao", profession: evil, category: "health", headline: evil, about: [evil], servicesTitle: "Treatments", ctaLabel: "Book",
  services: [{ name: evil, description: evil, source: src }, { name: "Hidden thing", description: "", source: null }], suggestedServices: [], credentials: [],
  reviews: [{ quote: evil, author: evil, sourceName: evil, source: src }], rating: null,
  contacts: [{ type: "booking", value: "javascript:alert(1)", source: src }, { type: "phone", value: "+91 1234 5\" onclick=x", source: src }],
  hours: [], hoursSource: null, links: [], gaps: [],
}, { urls: new Set([src]), text: evil }, null, []);

test("generated sites escape content, skip hidden items and refuse script links", () => {
  for (const look of ["calm", "bold", "ledger", "warm"] as const) {
    const page = renderSite({ ...profile, look });
    assert.ok(!page.includes("<img src=x"));
    assert.ok(!page.includes("javascript:"));
    assert.ok(!page.includes("Hidden thing"));
    assert.equal(page.match(/<\/script>/g)?.length, 1);
    assert.ok(page.includes('href="tel:+9112345"'));
  }
});

test("accent colours stay readable whatever the owner picks", () => {
  for (const c of ["#ffff00", "#ffffff", "#000000", "#f0532d", "#8a8a8a"]) {
    const { on, text } = accentColors(c, "#ffffff");
    assert.ok(contrast(c, on) >= 4.5, `${c} on ${on}`);
    assert.ok(contrast(text, "#ffffff") >= 4.5);
  }
});

const engine: Engine = {
  identify: async () => [{ name: "A", profession: "", place: "", summary: "", links: [], placeId: null }],
  build: async () => structuredClone(profile),
};
test("the whole journey: search, choose, edit, publish, delete", async () => {
  const app = createApp(new Store(":memory:"), engine);
  const call = (path: string, method = "GET", body?: unknown) => app.request(path, { method, ...(body !== undefined && { body: JSON.stringify(body) }) });
  const settle = () => new Promise((r) => setTimeout(r, 10));
  assert.equal((await call("/api/projects", "POST", { name: " " })).status, 400);
  assert.equal((await call("/api/projects", "POST", { name: "Asha", links: ["javascript:alert(1)"] })).status, 400);

  const { id } = (await (await call("/api/projects", "POST", { name: "Asha" })).json() as any);
  const at = `/api/projects/${id}`;
  await settle();
  assert.equal((await call(`${at}/choose`, "POST", { index: 7 })).status, 400);
  const twice = await Promise.all([call(`${at}/choose`, "POST", { index: 0 }), call(`${at}/choose`, "POST", { index: 0 })]);
  assert.deepEqual(twice.map((r) => r.status).sort(), [200, 409]);
  await settle();
  assert.equal(((await (await call(at)).json() as any)).status, "ready");
  assert.equal((await call(`${at}/profile`, "PUT", { ...profile, accent: "red;}" })).status, 400);
  assert.equal((await call(`${at}/profile`, "PUT", { ...profile, headline: "First" })).status, 200);

  assert.equal((await call(`${at}/publish`, "POST", {})).status, 400, "needs consent");
  const { url } = (await (await call(`${at}/publish`, "POST", { consent: true })).json() as any);
  assert.equal(url, "/s/dr-asha-rao");
  await call(`${at}/profile`, "PUT", { ...profile, headline: "Second" });
  assert.match(await (await call(url)).text(), /<h1>First<\/h1>/, "edits stay private until published again");
  assert.equal(((await (await call(`${at}/publish`, "POST", { consent: true })).json() as any)).url, url);
  assert.match(await (await call(url)).text(), /<h1>Second<\/h1>/);

  await call(at, "DELETE");
  assert.equal((await call(url)).status, 404);
  assert.equal((await call(at)).status, 404);
});

test("the password protects the builder but not published sites", async () => {
  const store = new Store(":memory:");
  const app = createApp(store, engine, { password: "s3cret" });
  store.publish({ id: "x", profile, slug: null } as any, "<h1>Public</h1>");
  const get = async (path: string, pass?: string) => (await app.request(path, { headers: pass ? { authorization: `Basic ${btoa(`anyone:${pass}`)}` } : {} })).status;
  assert.deepEqual(await Promise.all([get("/"), get("/api/config"), get("/api/projects/x/preview"), get("/", "wrong"), get("/s/../api/config")]), [401, 401, 401, 401, 401]);
  assert.deepEqual(await Promise.all([get("/", "s3cret"), get("/health"), get("/s/dr-asha-rao")]), [200, 200, 200]);
});
