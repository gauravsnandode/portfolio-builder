import { createHmac } from "node:crypto";
import type { Context, Hono } from "hono";
import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import * as oidc from "openid-client";

/** `user` is the signed-in email, set once the session is checked. */
export type AppEnv = { Variables: { user?: string } };
export interface AuthConfig { issuer: string; clientId: string; clientSecret: string; publicUrl: string }
export interface Auth { addRoutes(app: Hono<AppEnv>): void; user(c: Context): Promise<string | null> }

const DOMAIN = "@coditas.com";
const SESSION_SECONDS = 12 * 60 * 60;

/** Signs people in with Potato, Coditas' OpenID Connect service. Only Coditas emails get in. */
export function potato({ issuer, clientId, clientSecret, publicUrl }: AuthConfig): Auth {
  const key = createHmac("sha256", clientSecret).update("portfolio-builder session").digest("hex");
  const redirect_uri = new URL("/auth/callback", publicUrl).href;
  const cookie = { httpOnly: true, secure: publicUrl.startsWith("https://"), sameSite: "Lax", path: "/" } as const;

  // Looked up on first use and tried again if Potato was down.
  let ready: Promise<oidc.Configuration> | undefined;
  const config = () => (ready ??= oidc.discovery(new URL(issuer), clientId, clientSecret, undefined, {
    execute: [oidc.enableNonRepudiationChecks, ...(new URL(issuer).hostname === "localhost" ? [oidc.allowInsecureRequests] : [])],
  }).catch((e) => { ready = undefined; throw e; }));

  const page = (c: Context, message: string, status: 400 | 403) =>
    c.html(`<!doctype html><meta name="viewport" content="width=device-width"><title>Sign in</title><p>${message}</p><p><a href="/auth/login">Sign in again</a></p>`, status);

  return {
    addRoutes(app) {
      app.get("/auth/login", async (c) => {
        const verifier = oidc.randomPKCECodeVerifier();
        const state = oidc.randomState();
        const url = oidc.buildAuthorizationUrl(await config(), {
          redirect_uri, state, scope: "openid profile email",
          code_challenge: await oidc.calculatePKCECodeChallenge(verifier), code_challenge_method: "S256",
        });
        await setSignedCookie(c, "login", `${state}.${verifier}`, key, { ...cookie, maxAge: 600 });
        return c.redirect(url.href);
      });

      app.get("/auth/callback", async (c) => {
        const [state, verifier] = ((await getSignedCookie(c, key, "login")) || "").split(".");
        deleteCookie(c, "login", cookie);
        if (!state || !verifier) return page(c, "That sign-in took too long or was started in another browser.", 400);
        let claims;
        try {
          // The app sits behind a proxy, so build the address from its public one.
          const here = new URL(`/auth/callback${new URL(c.req.url).search}`, publicUrl);
          claims = (await oidc.authorizationCodeGrant(await config(), here, { pkceCodeVerifier: verifier, expectedState: state, idTokenExpected: true })).claims();
        } catch (e) {
          console.error("[auth]", e);
          return page(c, "We could not sign you in.", 400);
        }
        const email = typeof claims?.email === "string" ? claims.email.toLowerCase() : "";
        if (!email.endsWith(DOMAIN) || claims?.email_verified === false) return page(c, `Please use your ${DOMAIN} account.`, 403);
        await setSignedCookie(c, "session", `${Date.now() + SESSION_SECONDS * 1000}.${email}`, key, { ...cookie, maxAge: SESSION_SECONDS });
        return c.redirect("/");
      });

      app.post("/auth/logout", (c) => { deleteCookie(c, "session", cookie); return c.json({ ok: true }); });
    },

    async user(c) {
      const value = (await getSignedCookie(c, key, "session")) || "";
      const at = value.indexOf(".");
      return at > 0 && Number(value.slice(0, at)) > Date.now() ? value.slice(at + 1) : null;
    },
  };
}
