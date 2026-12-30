import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { createApp } from "../src/app.ts";
import { type Auth, potato } from "../src/auth.ts";
import type { Engine } from "../src/engine.ts";
import { Store } from "../src/store.ts";

// A stand-in for Potato that checks PKCE and signs ID tokens like the real one.
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const stranger = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
let person: Record<string, unknown> = {};
let signer = privateKey;
let challenge = "";
let issuer = "";
const server = createServer(async (req, res) => {
  const json = (v: unknown, status = 200) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(v));
  if (req.url === "/.well-known/openid-configuration") return json({ issuer, authorization_endpoint: `${issuer}/auth`, token_endpoint: `${issuer}/auth/token`, jwks_uri: `${issuer}/jwks`, id_token_signing_alg_values_supported: ["RS256"], response_types_supported: ["code"], subject_types_supported: ["public"] });
  if (req.url === "/jwks") return json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "1", alg: "RS256", use: "sig" }] });
  let body = "";
  for await (const chunk of req) body += chunk;
  if (createHash("sha256").update(new URLSearchParams(body).get("code_verifier") ?? "").digest("base64url") !== challenge) return json({ error: "invalid_grant" }, 400);
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: "RS256", kid: "1" })}.${b64({ iss: issuer, aud: "client", sub: "u1", iat: now, exp: now + 300, ...person })}`;
  json({ access_token: "x", token_type: "Bearer", id_token: `${unsigned}.${sign("sha256", Buffer.from(unsigned), signer).toString("base64url")}` });
});

let auth: Auth;
const store = new Store(":memory:");
const engine: Engine = { identify: async () => [], build: async () => { throw new Error("unused"); } };
let app: ReturnType<typeof createApp>;
before(async () => {
  await new Promise<void>((r) => server.listen(0, "localhost", r));
  issuer = `http://localhost:${(server.address() as AddressInfo).port}`;
  auth = potato({ issuer, clientId: "client", clientSecret: "secret", publicUrl: "https://builder.example" });
  app = createApp(store, engine, { auth });
});
after(() => server.close());

const cookies = (r: Response) => r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
async function signIn(claims: Record<string, unknown>, tamper = (q: string) => q) {
  person = claims;
  const start = await app.request("/auth/login");
  const url = new URL(start.headers.get("location")!);
  challenge = url.searchParams.get("code_challenge")!;
  assert.equal(url.searchParams.get("redirect_uri"), "https://builder.example/auth/callback");
  return app.request(`/auth/callback?${tamper(`code=abc&state=${url.searchParams.get("state")}`)}`, { headers: { cookie: cookies(start) } });
}

test("without a session only published sites, health and sign-in are open", async () => {
  store.publish({ id: "x", profile: { displayName: "Asha" }, slug: null } as any, () => "<h1>Public</h1>");
  const status = async (path: string, init?: RequestInit) => (await app.request(path, init)).status;
  assert.deepEqual(await Promise.all([status("/s/asha"), status("/health")]), [200, 200]);
  assert.deepEqual(await Promise.all([status("/api/config"), status("/api/projects/x/preview"), status("/s/../api/config"), status("/api/projects", { method: "POST", body: '{"name":"Asha"}' }), status("/api/config", { headers: { cookie: "session=9999999999999.a@coditas.com.forged" } })]), [401, 401, 401, 401, 401]);
  assert.equal((await app.request("/")).headers.get("location"), "/auth/login");
});

test("Coditas staff get in, and each person sees only their own drafts", async () => {
  const done = await signIn({ email: "A@coditas.com", email_verified: true });
  assert.equal(done.headers.get("location"), "/");
  const set = done.headers.getSetCookie().find((c) => c.startsWith("session="))!;
  assert.match(set, /HttpOnly/); assert.match(set, /Secure/); assert.match(set, /SameSite=Lax/);
  const a = { cookie: cookies(done) };
  const b = { cookie: cookies(await signIn({ email: "b@coditas.com" })) };
  assert.equal(((await (await app.request("/api/config", { headers: a })).json()) as any).user, "a@coditas.com");
  const { id } = (await (await app.request("/api/projects", { method: "POST", body: '{"name":"Asha"}', headers: a })).json()) as any;
  assert.equal((await app.request(`/api/projects/${id}`, { headers: b })).status, 404);
  await app.request(`/api/projects/${id}`, { method: "DELETE", headers: b });
  assert.equal((await app.request(`/api/projects/${id}`, { headers: a })).status, 200, "someone else cannot delete it");
});

test("outsiders, unverified emails, forged tokens and wrong states are refused", async () => {
  const outcome = async (r: Promise<Response>) => { const x = await r; return [x.status, cookies(x).includes("session=")]; };
  assert.deepEqual(await outcome(signIn({ email: "x@gmail.com", email_verified: true })), [403, false]);
  assert.deepEqual(await outcome(signIn({ email: "x@coditas.com.evil.com" })), [403, false]);
  assert.deepEqual(await outcome(signIn({ email: "x@coditas.com", email_verified: false })), [403, false]);
  assert.deepEqual(await outcome(signIn({ email: "x@coditas.com" }, () => "code=abc&state=wrong")), [400, false]);
  assert.deepEqual(await outcome(signIn({ email: "x@coditas.com", aud: "another-app" })), [400, false]);
  signer = stranger;
  assert.deepEqual(await outcome(signIn({ email: "x@coditas.com" })), [400, false]);
  signer = privateKey;
  assert.equal((await app.request("/auth/callback?code=abc&state=x")).status, 400);
});
