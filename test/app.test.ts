import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "../src/app.ts";
import type { Engine } from "../src/engine.ts";
import { ground } from "../src/ground.ts";
import { guess, tiles } from "../public/tiles.js";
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

test("tiles repeat for the same name, differ between names, and never carry typed markup", () => {
  const set = (name: string) => tiles({ name, category: "food", count: 16 }).join("");
  assert.equal(set("Asha Rao"), set(" asha rao "));
  assert.notEqual(set("Asha Rao"), set("Vikram Shah"));
  assert.match(set("आशा"), />आ<\/text>/);
  for (const name of ["<script>", "&<>\"'", ""]) assert.ok(!/script|<>|&/i.test(set(name)));
  assert.deepEqual(["gym trainer", "dentist", "CA", "home baker", "lawyer", "plumber", "astronaut", ""].map(guess), ["fitness", "health", "finance", "food", "legal", "trades", null, null]);
});

test("Google photos are looked up fresh, only for the project's own listing, and vanish quietly", async (t) => {
  process.env.GOOGLE_MAPS_API_KEY = "test";
  t.after(() => { delete process.env.GOOGLE_MAPS_API_KEY; });
  const asked: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    asked.push(url);
    return Response.json(url.includes("/media") ? { photoUri: "https://lh3.googleusercontent.com/p/one" } : { displayName: { text: "Smile" }, photos: [{ name: "places/abc/photos/1", authorAttributions: [{ displayName: "Smile" }] }] });
  });
  const store = new Store(":memory:");
  const full = { ...profile, placeId: "abc", googlePhotos: [{ author: "Smile", authorUrl: "", show: true }], contacts: [{ type: "address" as const, value: "Baner, Pune", source: null, checked: true, show: true }] };
  const p = { id: "x", status: "ready" as const, input: { name: "A", domain: "", place: "", links: [] }, steps: [], candidates: [], profile: full, error: null, slug: null };
  store.save(p);
  const app = createApp(store, { identify: async () => [], build: async () => full });
  const put = await app.request("/api/projects/x/profile", { method: "PUT", body: JSON.stringify({ ...full, placeId: "someone-else" }) });
  assert.equal(put.status, 200);
  assert.equal(store.get("x")?.profile?.placeId, "abc");
  const { url } = (await (await app.request("/api/projects/x/publish", { method: "POST", body: '{"consent":true}' })).json()) as { url: string };
  const site = await (await app.request(url)).text();
  assert.ok(site.includes(`src="${url}/photo/0"`) && site.includes("Photo: Smile, Google Maps") && site.includes("output=embed"));
  const hit = await app.request(`${url}/photo/0`);
  assert.equal(hit.headers.get("location"), "https://lh3.googleusercontent.com/p/one");
  assert.equal(hit.headers.get("cache-control"), "no-store");
  assert.equal((await app.request(`${url}/photo/1`)).headers.get("content-type"), "image/gif", "a missing photo is a clear pixel");
  assert.equal((await app.request("/s/nobody/photo/0")).headers.get("content-type"), "image/gif");
  assert.ok(asked.every((a) => a.includes("places/abc")));
  assert.ok(!(await (await app.request("/api/projects/x/download")).text()).includes("photo/0"), "a download has no server to ask");
  const old: any = { ...full }; delete old.placeId; delete old.googlePhotos; delete old.showMap;
  assert.ok(renderSite(old, "photo/").includes("Find us"), "drafts saved before this still open");
});
