// Records public/help/how-it-works.mp4 from the app in demo mode (made-up data, no paid calls).
// Needs Google Chrome. Run:  npm i --no-save playwright-core ffmpeg-static && node --env-file=.env scripts/record-help.mjs
// The key is only used when a spoken line in SPOKEN has changed.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import ffmpeg from "ffmpeg-static";
import { chromium } from "playwright-core";
import { music, voice } from "./help-audio.mjs";

/** What is said when a caption starting with this text appears. */
const SPOKEN = {
  "How to build your website": "Here's how to get your own website, just from your name.",
  "1.": "First, type your name. Adding your work and city helps us find the right person.",
  "2.": "We look for your public pages. This can take a few minutes.",
  "3.": "Pick the one that's you. We only use that person's details.",
  "4.": "Then we write your website, and check facts against their sources.",
  "5.": "Read everything. Change any text, and the preview updates.",
  "6.": "Tap a suggested service to add it, if you offer it.",
  "7.": "Anything we couldn't confirm stays hidden until you tick it.",
  "8.": "Choose a look you like.",
  "9.": "Confirm it's your business, then publish.",
  "Your website is live.": "Your website is live! Share the link with your customers.",
  "Ready when": "Now, try it with your own name."
};
const clips = {};
for (const [k, text] of Object.entries(SPOKEN)) clips[k] = await voice(text);

const PORT = 3141, URL_ = `http://127.0.0.1:${PORT}`, W = 1120, H = 630, BAR = 78;
mkdirSync("data", { recursive: true });
const dir = mkdtempSync("data/video-");
const server = spawn(process.execPath, ["src/server.ts"], { env: { ...process.env, DEMO: "1", DB_PATH: ":memory:", PORT, NODE_ENV: "", POTATO_CLIENT_ID: "" }, stdio: "ignore" });

// The app runs in a frame; the caption bar and cursor live around it, so they never cover its controls.
const stage = `<!doctype html><style>*{margin:0;box-sizing:border-box}body{width:${W}px;height:${H + BAR}px;overflow:hidden;background:#15171c;font-family:"Avenir Next",system-ui,sans-serif;color:#fff}
iframe{display:block;border:0;width:${W}px;height:${H}px;background:#fff}
#cap{height:${BAR}px;display:flex;align-items:center;justify-content:space-between;gap:24px;padding:0 28px;font-size:23px;font-weight:600}#cap small{font-size:14px;font-weight:400;color:#c5c9d3;white-space:nowrap}
#card{pointer-events:none;position:fixed;inset:0 0 ${BAR}px;background:#2440d6;color:#fff;display:grid;place-content:center;text-align:center;gap:14px;transition:opacity .5s}@font-face{font-family:Bricolage;src:url(/fonts/bricolage.woff2);font-weight:400 800}#card b{font:800 74px/1 Bricolage;letter-spacing:-.035em}#card span{font-size:23px}
#cur{pointer-events:none;position:fixed;left:0;top:0;width:26px;height:26px;transform:translate(560px,420px);transition:transform .7s cubic-bezier(.4,0,.2,1);z-index:9}#cur.hit::after{content:"";position:absolute;left:-15px;top:-15px;width:34px;height:34px;border-radius:50%;background:#2440d666}</style>
<iframe src="/"></iframe><div id="card"><b></b><span></span></div><div id="cap"><span></span><small>Example with made-up details</small></div>
<div id="cur"><svg viewBox="0 0 24 24" width="26"><path d="M3 2l7.5 19 2.6-7.9L21 10.5z" fill="#111" stroke="#fff" stroke-width="1.6"/></svg></div>`;

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (let i = 0; i < 40; i++) { if (await fetch(`${URL_}/health`).then((r) => r.ok, () => false)) break; await wait(100); }
  const page = await browser.newPage({ viewport: { width: W, height: H + BAR }, deviceScaleFactor: 1.5 });
  page.setDefaultTimeout(8_000);
  await page.route("**/*", async (route) => {
    const { pathname, origin } = new URL(route.request().url());
    if (pathname === "/stage") return route.fulfill({ contentType: "text/html", body: stage });
    if (origin !== URL_ || route.request().resourceType() !== "document") return route.continue();
    const res = await route.fetch(); // allow the app to be framed, for this recording only
    const headers = res.headers(); delete headers["content-security-policy"];
    return route.fulfill({ response: res, headers });
  });
  await page.goto(`${URL_}/stage`);
  const app = page.frameLocator("iframe").first();
  const preview = app.frameLocator(".preview iframe");
  await app.locator(".sentence").waitFor();
  await app.locator(".video").evaluate((n) => { n.replaceChildren(); n.textContent = "Your website"; n.classList.add("stand-in"); }); // no video inside the video
  await app.locator("#demo").evaluate((n) => n.remove()); // the caption bar already says it is an example

  const cues = [];
  const quiet = () => wait(Math.max(0, (cues.at(-1)?.end ?? 0) + 350 - Date.now()));
  /** Shows a caption and notes when to speak it, once the line before it has finished. */
  const say = async (text) => {
    await quiet();
    await page.evaluate((t) => { document.querySelector("#cap span").textContent = t; }, text);
    const clip = clips[Object.keys(SPOKEN).find((k) => text.startsWith(k))];
    cues.push({ file: clip.file, at: Date.now(), end: Date.now() + clip.seconds * 1000 });
  };
  const card = (title, sub) => page.evaluate(([a, b]) => { const c = document.querySelector("#card"); c.style.opacity = a ? 1 : 0; if (a) { c.children[0].textContent = a; c.children[1].textContent = b; } }, [title, sub]);
  const point = async (target) => {
    await target.evaluate((n) => n.scrollIntoView({ block: "center", behavior: "smooth" }));
    await wait(650);
    const b = await target.boundingBox();
    await page.evaluate(([x, y]) => { document.querySelector("#cur").style.transform = `translate(${x}px,${y}px)`; }, [b.x + Math.min(b.width / 2, 90), b.y + b.height / 2]);
    await wait(800);
  };
  const click = async (target) => {
    await point(target);
    await page.evaluate(() => { const c = document.querySelector("#cur"); c.classList.add("hit"); setTimeout(() => c.classList.remove("hit"), 250); });
    await target.click();
  };
  const type = async (target, text) => { await click(target); await target.fill(""); await target.pressSequentially(text, { delay: 55 }); };

  const frames = [];
  const cdp = await page.context().newCDPSession(page);
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = `${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(join(dir, file), Buffer.from(data, "base64"));
    frames.push({ file, at: metadata.timestamp });
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await card("Your website, from your name", "How it works, in about a minute");
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W * 1.5, maxHeight: (H + BAR) * 1.5 });
  await wait(500);
  await say("How to build your website");
  await quiet();

  await card("");
  await say("1. Type your name. Your work and city help us find you.");
  await wait(700);
  await type(app.locator("[name=name]"), "Asha Rao");
  await type(app.locator("[name=domain]"), "dentist");
  await type(app.locator("[name=place]"), "Pune");
  await wait(500);
  await click(app.locator("button.go"));
  await say("2. We look for your public pages. This can take a few minutes.");
  await app.locator(".match").first().waitFor();
  await say("3. Pick the one that is you. We use only that person's details.");
  await wait(2200);
  await click(app.locator(".match button").first());
  await say("4. We write your website and check facts against their sources.");
  await app.locator(".editor").waitFor();
  await wait(700);
  await say("5. Read everything. Change any text and the preview updates.");
  await wait(1500);
  await type(app.locator(".panel textarea").first(), "Gentle dental care for the whole family");
  await preview.locator("h1", { hasText: "whole family" }).waitFor();
  await wait(1800);
  await say("6. Tap a suggested service to add it, if you offer it.");
  await click(app.getByRole("button", { name: "+ Dental implants" }));
  await wait(1800);
  await say("7. Items we could not confirm stay hidden until you tick them.");
  await point(app.locator(".unsure").first());
  await wait(2600);
  await say("8. Choose a look you like.");
  await click(app.locator(".looks label", { hasText: "Warm" }));
  await wait(2000);
  await click(app.locator(".looks label", { hasText: "Calm" }));
  await wait(1300);
  await say("9. Confirm it is your business, then publish.");
  await click(app.locator(".publish input[type=checkbox]"));
  await click(app.getByRole("button", { name: "Publish", exact: true }));
  const link = app.locator(".publish a");
  await link.waitFor();
  await point(link);
  await wait(1200);
  const live = await link.getAttribute("href");
  await page.evaluate((u) => { document.querySelector("iframe").src = u; document.querySelector("#cur").style.opacity = 0; }, live);
  await say("Your website is live. Share the link with your customers.");
  await app.locator("#services").waitFor();
  await wait(1800);
  for (const id of ["#services", "#reviews", "#find", "#contact"]) { await app.locator(id).evaluate((n) => n.scrollIntoView({ behavior: "smooth" })); await wait(1500); }
  await card("Now try it with your name", "You can change or take down your website at any time");
  await say("Ready when you are");
  await quiet();
  await wait(1500);
  await cdp.send("Page.stopScreencast");
  const end = Date.now() / 1000;

  const list = frames.map((f, i) => `file '${f.file}'\nduration ${Math.max(0.001, (frames[i + 1]?.at ?? Math.max(end, f.at + 0.1)) - f.at).toFixed(4)}`).join("\n");
  writeFileSync(join(dir, "list.txt"), `${list}\nfile '${frames.at(-1).file}'\n`);
  mkdirSync("public/help", { recursive: true });
  const run = (args) => { const r = spawnSync(ffmpeg, ["-y", "-loglevel", "error", ...args], { stdio: "inherit" }); if (r.status) throw new Error("ffmpeg failed"); };
  const length = end - frames[0].at;
  music(join(dir, "music.wav"), length);
  // Each line starts with its caption, and the music dips while someone is speaking.
  const spoken = cues.map((c, i) => `[${i + 2}:a]aresample=44100,adelay=${Math.max(0, Math.round(c.at - frames[0].at * 1000))}:all=1[v${i}]`);
  const mix = [...spoken, `${cues.map((_, i) => `[v${i}]`).join("")}amix=${cues.length}:normalize=0,apad=whole_dur=${length.toFixed(2)},asplit[voice][key]`, "[1:a]volume=0.32[music]", "[music][key]sidechaincompress=threshold=0.02:ratio=6:attack=60:release=500[low]", "[voice][low]amix=2:normalize=0:duration=first,loudnorm=I=-17:TP=-1.5,aresample=44100[a]"].join(";");
  run(["-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"), "-i", join(dir, "music.wav"), ...cues.flatMap((c) => ["-i", c.file]), "-filter_complex", mix, "-map", "0:v", "-map", "[a]", "-c:a", "aac", "-b:a", "128k", "-shortest", "-vf", "fps=25,scale=1280:-2:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "25", "-preset", "slow", "-tune", "animation", "-movflags", "+faststart", "public/help/how-it-works.mp4"]);
  run(["-ss", "2", "-i", "public/help/how-it-works.mp4", "-frames:v", "1", "-q:v", "4", "public/help/how-it-works.jpg"]);
  console.log(`${frames.length} frames, ${(end - frames[0].at).toFixed(0)} seconds`);
} finally {
  await browser.close();
  server.kill();
  rmSync(dir, { recursive: true, force: true });
}
