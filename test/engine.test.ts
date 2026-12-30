import assert from "node:assert/strict";
import { test } from "node:test";
import OpenAI from "openai";
import { makeEngine } from "../src/engine.ts";
import { ground } from "../src/ground.ts";
import { complete, makeLlm, type Send, withBackups } from "../src/llm.ts";
import { getPlace, toPlace } from "../src/places.ts";
import { type Draft, Profile } from "../src/schema.ts";
import { TavilyAccountError, type Web } from "../src/tavily.ts";

const draft: Draft = {
  displayName: "Asha Rao", profession: "Dentist", category: "health", headline: "Calm care", about: ["Text"], servicesTitle: "Treatments", ctaLabel: "Book",
  services: [{ name: "Cleaning", description: "", source: "https://www.practo.com/asha/" }, { name: "Implants", description: "", source: "https://invented.example/x" }, { name: "Braces", description: "", source: null }],
  suggestedServices: [], credentials: [],
  reviews: [
    { quote: "Very gentle, and on time!", author: "R", sourceName: "Practo", source: "https://practo.com/asha" },
    { quote: "She changed my life", author: "S", sourceName: "Practo", source: "https://practo.com/asha" },
  ],
  rating: { value: 4.6, count: 10, sourceName: "Practo", source: "https://practo.com/asha" },
  contacts: [{ type: "phone", value: "098765 43210", source: "https://practo.com/asha" }],
  hours: [], hoursSource: null, links: [{ label: "Mine", url: "https://instagram.com/asha" }, { label: "Bad", url: "javascript:alert(1)" }], gaps: [],
};
const evidence = { urls: new Set(["https://practo.com/asha"]), text: "Reviews: “Very gentle and on time” said R." };

test("only claims from pages really read are shown", () => {
  const p = ground(draft, evidence, null, ["https://www.instagram.com/asha/"]);
  assert.deepEqual(p.services.map((s) => s.show), [true, false, false]);
  assert.deepEqual(p.reviews.map((r) => r.show), [true, false], "a review that is not on the page is hidden");
  assert.deepEqual(p.links.map((l) => [l.url, l.show]), [["https://instagram.com/asha", true]]);
  assert.equal(p.look, "calm");
});

test("Google listing data wins over the model and phone numbers are not repeated", () => {
  const place = toPlace({
    id: "abc", displayName: { text: "Asha" }, formattedAddress: "Baner, Pune", googleMapsUri: "https://maps.google.com/?cid=1", internationalPhoneNumber: "+91 98765 43210",
    rating: 4.9, userRatingCount: 300, regularOpeningHours: { weekdayDescriptions: ["Monday: 10:00 AM – 7:00 PM"] },
    reviews: [{ originalText: { text: "Great" }, authorAttribution: { displayName: "K" } }, { rating: 5 }],
  });
  const p = ground(draft, evidence, place, []);
  assert.equal(p.rating?.value, 4.9);
  assert.deepEqual(p.contacts.map((c) => c.value), ["+91 98765 43210", "Baner, Pune"]);
  assert.deepEqual(p.hours.rows, [{ days: "Monday", time: "10:00 AM – 7:00 PM" }]);
  assert.equal(p.reviews[0]?.author, "K");
});

type Reply = Awaited<ReturnType<Send>>;
const say = (content: string, finish_reason = "stop") => ({ choices: [{ finish_reason, message: { role: "assistant", content } }] }) as unknown as Reply;
const call = (...calls: [string, unknown][]) => ({ choices: [{ finish_reason: "tool_calls", message: { role: "assistant", content: null, extra: "keep me",
  tool_calls: calls.map(([name, input], i) => ({ id: `t${i}`, type: "function", function: { name, arguments: typeof input === "string" ? input : JSON.stringify(input) } })) } }] }) as unknown as Reply;
const page = { url: "https://practo.com/asha", title: "Asha", text: evidence.text };
const working: Web = { search: async () => [page], read: async () => ({ pages: [page], failed: [] }) };
const fake = (replies: (Reply | Error)[], web: Web = working) => {
  const sent: any[] = [];
  const send: Send = async (params) => { sent.push(structuredClone(params)); const r = replies.shift()!; if (r instanceof Error) throw r; return r; };
  return { sent, engine: makeEngine(makeLlm(send, web)) };
};
const input = { name: "Asha Rao", domain: "dentist", place: "Pune", links: [] };
const candidate = { name: "Asha Rao", profession: "Dentist", place: "Pune", summary: "", links: ["https://practo.com/asha"], placeId: null };
const search: [string, unknown] = ["web_search", { query: "Asha Rao dentist" }];
const read: [string, unknown] = ["read_pages", { urls: ["https://practo.com/asha"] }];
const nobody = '{"candidates":[]}';

test("identify answers every tool call and drops unknown listing ids", async () => {
  const { sent, engine } = fake([call(search, read, ["web_search", "{broken"]), say("notes"), say(JSON.stringify({ candidates: [{ ...candidate, placeId: "made-up" }] }))]);
  const steps: string[] = [];
  const found = await engine.identify(input, (s) => steps.push(s));
  assert.equal(found[0]?.placeId, null);
  const added = sent[1].messages.slice(2);
  assert.equal(added[0].extra, "keep me", "provider data is returned untouched");
  assert.deepEqual(added.slice(1).map((m: any) => [m.tool_call_id, m.content.startsWith("Error")]), [["t0", false], ["t1", false], ["t2", true]]);
  assert.equal(sent[2].tools, undefined);
  assert.ok(steps.includes("Reading practo.com"));
});

test("search limits are enforced", async () => {
  let calls = 0;
  const { engine } = fake([call(...Array.from({ length: 9 }, () => search)), say("notes"), say(nobody)], { ...working, search: async () => { calls++; return []; } });
  await engine.identify(input, () => {});
  assert.equal(calls, 6);
});

test("a search outage or bad key is reported, not shown as nobody found", async () => {
  const failing = (e: Error): Web => ({ ...working, search: async () => { throw e; } });
  const run = (e: Error) => fake([call(search), say("notes"), say(nobody)], failing(e)).engine.identify(input, () => {});
  await assert.rejects(run(new Error("Tavily 500")), /Tavily 500/);
  await assert.rejects(run(new TavilyAccountError("bad key")), TavilyAccountError);
});

test("build checks the written draft against pages Tavily returned", async () => {
  const { engine } = fake([call(read), say("notes"), say(JSON.stringify(draft))]);
  const p = await engine.build(input, candidate, () => {});
  assert.deepEqual(p.reviews.map((r) => r.show), [true, false]);
  assert.deepEqual(p.services.map((s) => s.show), [true, false, false]);
});

test("JSON works without schema support, inside code fences, and after one correction", async () => {
  const unsupported = new OpenAI.BadRequestError(400, {}, "response_format not supported", new Headers());
  const { sent, engine } = fake([say("notes"), unsupported, say('{"wrong":1}'), say("```json\n" + nobody + "\n```")]);
  assert.deepEqual(await engine.identify(input, () => {}), []);
  assert.deepEqual(sent.slice(1).map((s) => s.response_format.type), ["json_schema", "json_object", "json_object"]);
});

test("without a confirmed match nothing is researched", async () => {
  const { sent, engine } = fake([say(JSON.stringify(draft))]);
  const p = await engine.build(input, null, () => {});
  assert.equal(sent.length, 1);
  assert.equal(sent[0].tools, undefined);
  assert.ok([...p.services, ...p.reviews, ...p.contacts, ...p.links].every((i) => !i.show));
});

test("a blocked or cut-off reply is an error, not a website", async () => {
  for (const reason of ["content_filter", "length"]) await assert.rejects(fake([say("", reason)]).engine.identify(input, () => {}), new RegExp(reason));
});

test("a busy model hands over to the backup, and a bad key is not retried", async () => {
  const busy = new OpenAI.InternalServerError(503, {}, "overloaded", new Headers());
  const used: string[] = [];
  const nap = async () => {};
  assert.equal(await withBackups(["a", "b"], async (m) => { used.push(m); if (used.length < 4) throw busy; return "ok"; }, nap), "ok");
  assert.deepEqual(used, ["a", "b", "a", "b"]);
  let tries = 0;
  await assert.rejects(withBackups(["a"], async () => { tries++; throw busy; }, nap), /503/);
  assert.equal(tries, 8);
  await assert.rejects(withBackups(["a", "b"], async () => { tries = -1; throw new OpenAI.AuthenticationError(401, {}, "bad key", new Headers()); }, nap), /401/);
  const asked: string[] = [];
  const refused = new OpenAI.UnprocessableEntityError(422, {}, "rejected by content safety screening", new Headers());
  await assert.rejects(withBackups(["a", "b"], async (m) => { asked.push(m); throw refused; }, nap), /422/);
  assert.deepEqual(asked, ["a"], "a safety refusal is not taken to another model");
});

test("a slow reply is left to finish and a silent one is given up on", async () => {
  const chunk = (delta: object, finish_reason: string | null = null) => `data: ${JSON.stringify({ id: "1", object: "chat.completion.chunk", created: 1, model: "m", choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
  const tool = { index: 0, id: "t0", type: "function", function: { name: "web_search", arguments: '{"query":' }, extra_content: { signature: "keep me" } };
  const openai = [chunk({ role: "assistant", tool_calls: [tool] }), chunk({ tool_calls: [{ index: 0, function: { arguments: '"x"}' } }] }), chunk({}, "tool_calls"), "data: [DONE]\n\n"];
  const whole = (id: string, q: string) => ({ id, type: "function", function: { name: "web_search", arguments: JSON.stringify({ query: q }) }, extra_content: { signature: id } });
  const gemini = [chunk({ role: "assistant", tool_calls: [whole("a", "1")] }), chunk({ tool_calls: [whole("b", "2")] }, "tool_calls")];
  const server = (stall: boolean, parts = openai) => new OpenAI({ apiKey: "k", baseURL: "http://test", maxRetries: 0, fetch: async (_url, init) => new Response(new ReadableStream({
    async start(c) {
      init?.signal?.addEventListener("abort", () => c.error(new DOMException("aborted", "AbortError")));
      for (const p of stall ? parts.slice(0, 1) : parts) { await new Promise((r) => setTimeout(r, 40)); c.enqueue(new TextEncoder().encode(p)); }
      if (!stall) c.close();
    } }), { headers: { "content-type": "text/event-stream" } }) });
  const params = { model: "m", messages: [{ role: "user" as const, content: "hi" }] };
  const reply = await complete(server(false), params, 100); // takes 160ms in all, never silent for 100ms
  const call = reply.choices[0]!.message.tool_calls![0] as any;
  assert.equal(call.function.arguments, '{"query":"x"}');
  assert.equal(call.extra_content?.signature, "keep me", "Gemini needs this sent back");
  await assert.rejects(complete(server(true), params, 100), OpenAI.APIConnectionTimeoutError);
  const both = (await complete(server(false, gemini), params, 100)).choices[0]!.message.tool_calls as any[];
  assert.deepEqual(both.map((c) => [c.id, c.function.arguments, c.extra_content.signature]), [["a", '{"query":"1"}', "a"], ["b", '{"query":"2"}', "b"]]);
  await assert.rejects(complete(server(false, openai.slice(0, 1)), params, 100), /cut off/);
});

test("only the business's own Google photos and its good reviews are shown", () => {
  const by = (displayName: string) => ({ name: `places/abc/photos/${displayName}`, authorAttributions: [{ displayName, uri: "//maps.google.com/x" }] });
  const review = (text: string, rating: number) => ({ rating, originalText: { text }, authorAttribution: { displayName: text } });
  const place = toPlace({
    id: "abc", displayName: { text: "Smile Clinic" }, googleMapsUri: "https://maps.google.com/?cid=1", photos: [by("A visitor"), by("smile clinic"), by("Smile Clinic"), by("Smile Clinic")],
    reviews: [review("Bad day", 1), review("One", 5), review("Two", 4), review("Three", 5), review("Four", 5)],
  });
  const p = ground({ ...draft, reviews: [{ quote: "One", author: "x", sourceName: "Google", source: null }] }, evidence, place, []);
  assert.deepEqual(p.googlePhotos, Array(2).fill(0).map((_, i) => ({ author: i ? "Smile Clinic" : "smile clinic", authorUrl: "https://maps.google.com/x", show: true })));
  assert.deepEqual(p.reviews.map((r) => [r.quote, r.show]), [["Bad day", false], ["One", true], ["Two", true], ["Three", true], ["Four", false]]);
});

test("a listing read through SerpApi: week order, original words, owner's still photos only, key kept out of errors", async (t) => {
  process.env.SERPAPI_KEY = "secret-key";
  t.after(() => { delete process.env.SERPAPI_KEY; });
  t.mock.method(console, "error", () => {});
  const img = (n: string, more = {}) => ({ image: `https://lh3.googleusercontent.com/gps/${n}=w5072-h3804-k-no`, ...more });
  let broken = false;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const q = new URL(url).searchParams;
    if (broken) return Response.json({ error: "Your account has run out of searches." }, { status: 429 });
    if (q.get("engine") === "google_maps_reviews") return Response.json({ reviews: [{ rating: 5, snippet: "Good", extracted_snippet: { original: "Accha", translated: "Good" }, user: { name: "K" }, link: "https://www.google.com/r" }, { rating: 5 }] });
    if (q.get("engine") === "google_maps_photos") { assert.equal(q.get("category_id"), "CgIgARICEAE"); return Response.json({ photos: [img("v", { video: "x" }), img("a"), { image: "https://evil.example/x" }, img("b"), img("c")] }); }
    return Response.json({ place_results: { title: "Smile", place_id: "abc", data_id: "0x1", type: ["Dentist"], rating: 4.8, reviews: 12, hours: [{ wednesday: "9 to 5" }, { monday: "Closed" }] } });
  });
  const place = (await getPlace("abc"))!;
  assert.deepEqual(place.hours, [{ days: "Monday", time: "Closed" }, { days: "Wednesday", time: "9 to 5" }]);
  assert.deepEqual(place.reviews, [{ quote: "Accha", author: "K", url: "https://www.google.com/r", stars: 5 }]);
  assert.deepEqual(place.photos.map((x) => x.url), ["https://lh3.googleusercontent.com/gps/a=w1200", "https://lh3.googleusercontent.com/gps/b=w1200"]);
  assert.equal(Profile.safeParse(ground(draft, evidence, place, [])).success, true);
  broken = true;
  await assert.rejects(getPlace("abc"), (e: Error) => /run out/.test(e.message) && !e.message.includes("secret-key"));
});

test("a wait the service asks for is respected, using whichever model is free first", async () => {
  const limit = (s: number) => new OpenAI.RateLimitError(429, undefined, `Quota exceeded. Please retry in ${s}s.`, new Headers());
  const waits: number[] = [];
  let n = 0;
  await withBackups(["a", "b"], async (m) => { if (++n < 3) throw limit(m === "a" ? 50 : 22.5); return "ok"; }, async (ms) => { waits.push(ms); });
  assert.deepEqual(waits, [22_500]);
});
