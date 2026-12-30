import { guess, PALETTES, tiles } from "./tiles.js";

const app = document.getElementById("app");

/** Fills a box with tiles for this name and trade, in the trade's colours. Every trade at once until we know it. */
function patch(box, { name = "", profession = "", category = guess(profession), count, columns, accent, letter }) {
  const { accent: own, spark, tint } = PALETTES[category] ?? { accent: "#e2401f", spark: "#ffffff", tint: "#cfdcff" };
  for (const [k, v] of Object.entries({ accent: accent ?? own, spark, tint })) box.style.setProperty(`--${k}`, v);
  box.querySelectorAll(":scope > .tile").forEach((t) => t.remove());
  box.insertAdjacentHTML("afterbegin", tiles({ name, category, profession, count, columns, letter }).join(""));
  return box;
}

/** Small element builder. Text is always set as text, never as HTML. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k in node && k !== "list") node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const show = (...nodes) => { app.replaceChildren(...nodes); scrollTo(0, 0); };
const safe = (url) => /^https?:\/\//i.test(url ?? "") ? url : null;
const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
const outLink = (url, text) => el("a", { href: url, target: "_blank", rel: "noopener" }, text);

async function api(path, method = "GET", body) {
  let res;
  try {
    // Reads time out so that one stuck request cannot freeze the progress screen; load() tries again.
    res = await fetch(`/api/${path}`, { method, ...(method === "GET" && { signal: AbortSignal.timeout(10_000) }), ...(body !== undefined && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
  } catch { throw new Error("We can't reach the server. Check your connection and try again."); }
  if (res.status === 401 && method === "GET") { location.assign("/auth/login"); return new Promise(() => {}); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Something went wrong. Please try again."), { status: res.status });
  return data;
}

// ---------- 1. Who are you ----------
function askWho(input = {}, message = "") {
  const field = (name, label, placeholder, required) =>
    el("input", { name, placeholder, required, "aria-label": label, value: input[name] ?? "", autocomplete: name === "name" ? "name" : "off", maxLength: 120 });
  const links = el("textarea", { name: "links", id: "links", placeholder: "https://instagram.com/yourname\nhttps://maps.app.goo.gl/…", value: (input.links ?? []).join("\n") });
  const error = el("p", { className: "error", role: "alert" }, message);
  const button = el("button", { className: "go" }, "Find me online");
  const form = el("form", {
    onsubmit: async (e) => {
      e.preventDefault();
      button.disabled = true;
      const f = new FormData(form);
      const own = f.get("links").split(/\s+/).filter(Boolean).map((l) => (/^https?:\/\//i.test(l) ? l : `https://${l}`));
      try {
        const { id } = await api("projects", "POST", { name: f.get("name"), domain: f.get("domain"), place: f.get("place"), links: own });
        location.hash = id;
      } catch (err) { error.textContent = err.message; button.disabled = false; }
    },
  },
  el("p", { className: "sentence" },
    el("label", {}, "I'm ", field("name", "Your name or business name", "your name", true)), " ",
    el("label", {}, "and I work as a ", field("domain", "What you do (optional)", "dentist, doctor…")), " ",
    el("label", {}, "in ", field("place", "Your city or area (optional)", "city or area"))),
  el("p", { className: "chips", role: "group", "aria-label": "Common kinds of work" }, ["Dentist", "Doctor", "Physiotherapist", "Gym trainer"].map((w) =>
    el("button", { type: "button", onclick: () => { form.elements.domain.value = w.toLowerCase(); form.dispatchEvent(new Event("input")); form.elements[form.elements.name.value ? "place" : "name"].focus(); } }, w))),
  el("p", { className: "hint" }, "Only your name is needed. Work and city help us find the right person."),
  el("details", { open: Boolean(input.links?.length) }, el("summary", {}, "Add your own links (optional, makes the result much better)"),
    el("label", { className: "field", htmlFor: "links" }, el("span", {}, "Instagram, Facebook, Google Maps, Practo or your old website, one per line"), links)),
  el("div", { className: "row" }, button), error);
  const video = el("div", { className: "video" }, el("video", { src: "/help/how-it-works.mp4?v=4", poster: "/help/how-it-works.jpg?v=4", controls: true, preload: "none", playsInline: true, "aria-label": "Video: type your name, pick your match, check the website, then publish" }));
  // The patchwork around the video follows what is typed, like the finished website will.
  const quilt = el("div", { className: "quilt" }, video);
  let drawn = "", timer;
  const draw = () => {
    const f = new FormData(form), name = f.get("name"), profession = f.get("domain");
    if (`${name}|${profession}` === drawn) return;
    drawn = `${name}|${profession}`;
    patch(quilt, { name, profession, count: 10, columns: 5 });
  };
  form.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(draw, 180); });
  drawn = null; draw();
  // People coming back to fix something need the form first on a phone, not the video.
  show(el("section", { className: `home${message || input.name ? " again" : ""}` },
    el("div", { className: "ask" },
      el("h1", {}, "Tell us your name. We'll build your website."),
      el("p", { className: "lead" }, "We look up what is already public about your work, write a website from it, and show you everything before it goes live."),
      form),
    el("div", { className: "watch" }, quilt, el("p", { className: "hint" }, "Watch how it works: one minute, with sound and captions. The person in it is made up."))));
}

// ---------- 2. Waiting ----------
function waiting(p) {
  const title = p.status === "searching" ? "Looking for you online" : "Building your website";
  const list = el("ol", { className: "steps", "aria-live": "polite" }, (p.steps.length ? p.steps : ["Getting started"]).slice(-8).map((s) => el("li", {}, s)));
  const old = app.querySelector("[data-wait]");
  if (old?.dataset.wait === p.status) return old.querySelector(".steps").replaceWith(list);
  show(el("section", { className: "waiting", "data-wait": p.status },
    el("div", {}, el("h1", {}, title),
      el("p", { className: "lead" }, "This usually takes a few minutes. You can close this page and come back to the same address."), list),
    patch(el("div", { className: "quilt working" }), { name: p.input.name, profession: p.input.domain, count: 20, columns: 5 })));
}

// ---------- 3. Is this you ----------
function choose(p) {
  const error = el("p", { className: "error", role: "alert" });
  const pick = async (index) => {
    app.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try { await api(`projects/${p.id}/choose`, "POST", { index }); load(p.id); }
    catch (e) { error.textContent = e.message; app.querySelectorAll("button").forEach((b) => (b.disabled = false)); }
  };
  const found = p.candidates.length > 0;
  show(el("section", { className: "step" },
    el("h1", {}, found ? "Which one is you?" : "We couldn't find you online"),
    el("p", { className: "lead" }, found ? "We only use information about the one you pick." : "That's fine. Add more detail and search again, or start with a simple page you fill in yourself."),
    found && el("div", { className: "matches" }, p.candidates.map((c, i) => el("div", { className: "match" },
      patch(el("div", { className: "strip" }), { name: c.name + c.place, profession: c.profession, count: 4, columns: 2, letter: false }),
      el("div", {}, el("h2", {}, c.name), el("p", {}, [c.profession, c.place].filter(Boolean).join(", ")), el("p", { className: "hint" }, c.summary),
        c.links.filter(safe).slice(0, 4).map((l) => outLink(l, host(l)))),
      el("button", { className: "go", onclick: () => pick(i) }, "This is me")))),
    el("div", { className: "row" },
      el("button", { className: "plain", onclick: () => restart(p.input) }, "Search again with more detail"),
      el("button", { className: "link", onclick: () => pick(null) }, p.input.links.length ? "None of these, just use my links" : "None of these, start with a simple page")),
    error));
}

// ---------- 4. Edit and publish ----------
const LOOKS = { calm: "Calm", bold: "Bold", ledger: "Classic", warm: "Warm" };
const CONTACTS = { phone: "Phone", whatsapp: "WhatsApp number, with country code", email: "Email", address: "Address", booking: "Booking link" };

function edit(p) {
  const d = p.profile;
  const status = el("p", { className: "status", role: "status" });
  const frame = el("iframe", { title: "Preview of your website", sandbox: "allow-same-origin allow-popups allow-scripts", src: `/api/projects/${p.id}/preview` });
  let timer, saving = Promise.resolve(), unsaved = false;

  function save() {
    clearTimeout(timer);
    if (!unsaved) return saving;
    unsaved = false;
    status.textContent = "Saving…";
    saving = saving.catch(() => {}).then(async () => {
      try {
        await api(`projects/${p.id}/profile`, "PUT", d);
        const y = frame.contentWindow?.scrollY ?? 0;
        frame.addEventListener("load", () => frame.contentWindow.scrollTo({ top: y, behavior: "instant" }), { once: true });
        frame.contentWindow.location.reload();
        status.textContent = "Saved";
      } catch (e) { unsaved = true; status.textContent = e.message; throw e; }
    });
    return saving;
  }
  const changed = () => { unsaved = true; clearTimeout(timer); timer = setTimeout(() => save().catch(() => {}), 700); };
  addEventListener("beforeunload", (e) => { if (unsaved && frame.isConnected) e.preventDefault(); });

  const input = (label, obj, key, { long, max = 300 } = {}) => el("label", { className: "field" }, el("span", {}, label),
    el(long ? "textarea" : "input", { value: obj[key], maxLength: max, oninput: (e) => { obj[key] = e.target.value; changed(); } }));

  /** One item with a "show on website" switch and a link to where we found it. */
  function entry(item, fields, remove) {
    const box = el("div", { className: `entry${item.show ? "" : " off"}` },
      el("div", { className: "top" },
        el("label", { className: "check" }, el("input", { type: "checkbox", checked: item.show, onchange: (e) => { item.show = e.target.checked; box.classList.toggle("off", !item.show); changed(); } }), item.added ? "A real customer wrote this, word for word. Show it on my website." : "Show on website"),
        safe(item.source) && outLink(item.source, `Found on ${host(item.source)}`),
        remove && el("button", { className: "link", onclick: remove }, "Remove")),
      !item.checked && el("p", { className: "unsure" }, "We could not confirm this. Show it only if you know it is right."), fields);
    return box;
  }
  /** A list section that redraws itself when items are added or removed. */
  function list(title, items, fields, { add, blank, intro, extra, max = 16 } = {}) {
    const section = el("section");
    const draw = () => section.replaceChildren(el("h2", {}, title), ...(intro ? [el("p", { className: "hint" }, intro)] : []),
      ...items.map((it) => entry(it, fields(it), () => { items.splice(items.indexOf(it), 1); draw(); changed(); })),
      ...(extra ? extra(draw) : []),
      ...(add && items.length < max ? [el("button", { className: "link", onclick: () => { items.push({ show: true, checked: true, source: null, ...blank }); draw(); [...section.querySelectorAll(".entry")].at(-1).querySelector(".field input, .field textarea")?.focus(); } }, add)] : []));
    draw();
    return section;
  }

  const paragraphs = { text: d.about.join("\n\n") };
  const about = input("About you", paragraphs, "text", { long: true, max: 6000 });
  about.addEventListener("input", () => { d.about = paragraphs.text.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).slice(0, 6).map((t) => t.slice(0, 2000)); });

  const photos = el("section");
  const upload = (label, onpick, multiple = false) => el("label", { className: "field" }, el("span", {}, label), el("input", { type: "file", accept: "image/*", multiple, onchange: async (e) => {
    try { await onpick(await Promise.all([...e.target.files].map(shrink))); drawPhotos(); changed(); } catch { status.textContent = "We could not read that photo. Try a JPG or PNG."; }
  } }));
  function drawPhotos() {
    photos.replaceChildren(el("h2", {}, "Photos"), el("p", { className: "hint" }, "Add your own. Apart from photos you put on your Google Maps listing, we never take photos from the internet, because they may belong to someone else."),
      ...(d.photo ? [el("div", { className: "thumbs" }, el("div", {}, el("img", { src: d.photo, alt: "Your main photo" }), el("button", { className: "link", onclick: () => { d.photo = null; drawPhotos(); changed(); } }, "Remove")))] : []),
      upload("Main photo of you or your place", async ([img]) => { d.photo = img ?? d.photo; }),
      ...(d.gallery.length ? [el("div", { className: "thumbs" }, d.gallery.map((g, i) => el("div", {}, el("img", { src: g, alt: `Photo ${i + 1}` }), el("button", { className: "link", onclick: () => { d.gallery.splice(i, 1); drawPhotos(); changed(); } }, "Remove"))))] : []),
      ...(d.gallery.length < 6 ? [upload("More photos (up to 6)", async (imgs) => { d.gallery = [...d.gallery, ...imgs].slice(0, 6); }, true)] : []));
  }
  drawPhotos();

  const agree = el("input", { type: "checkbox" });
  const result = el("div", { "aria-live": "polite" });
  const publishing = el("p", { className: "error", role: "alert" });
  const live = (url) => result.replaceChildren(patch(el("div", { className: "banner" }), { name: d.displayName, category: d.category, profession: d.profession, accent: d.accent, count: 6, columns: 6 }), el("p", { className: "online" }, "Your website is live: ", outLink(url, decodeURI(new URL(url, location).href))),
    el("button", { className: "link", onclick: async () => { try { await api(`projects/${p.id}/unpublish`, "POST", {}); result.replaceChildren(); } catch (e) { publishing.textContent = e.message; } } }, "Take it offline"));
  if (p.slug) live(`/s/${encodeURIComponent(p.slug)}`);

  const attempt = (work) => async () => { publishing.textContent = ""; try { await save(); await work(); } catch (e) { publishing.textContent = e.message; } };
  const panel = el("div", { className: "panel" },
    el("h1", {}, "Check your website"),
    el("p", { className: "lead" }, "Change anything you like. The preview updates as you type."),
    el("div", { className: "save" }, status, el("button", { className: "link", onclick: () => panel.querySelector(".publish").scrollIntoView({ behavior: "smooth" }) }, "Go to publish")),
    d.gaps.length > 0 && el("section", {}, el("h2", {}, "Ways to make it better"), el("ul", { className: "tips" }, d.gaps.map((g) => el("li", {}, g)))),
    el("section", {}, el("h2", {}, "Main text"),
      input("Name", d, "displayName", { max: 120 }), input("What you do", d, "profession", { max: 120 }), input("Headline", d, "headline", { long: true }), about, input("Main button", d, "ctaLabel", { max: 40 })),
    list("Services", d.services, (s) => [input("Name", s, "name", { max: 120 }), input("Description", s, "description", { long: true, max: 500 })], {
      add: "Add a service", blank: { name: "", description: "" },
      extra: (draw) => d.suggestedServices.length ? [el("p", { className: "hint field" }, "Do you also offer any of these? Tap to add."), el("div", { className: "chips" }, d.suggestedServices.map((s) => el("button", { onclick: () => {
        d.suggestedServices.splice(d.suggestedServices.indexOf(s), 1);
        d.services.push({ name: s, description: "", source: null, checked: true, show: true });
        draw(); changed();
      } }, `+ ${s}`)))] : [],
    }),
    list("Qualifications and experience", d.credentials, (c) => input("Text", c, "text"), { add: "Add another", blank: { text: "" } }),
    list("Reviews", d.reviews, (r) => r.added ? [input("What they wrote", r, "quote", { long: true, max: 3000 }), input("Customer's name", r, "author", { max: 120 }), input("Where they wrote it", r, "sourceName", { max: 80 })] : el("div", {}, el("p", { className: "field" }, `“${r.quote}”`), el("p", { className: "hint" }, `${r.author}, ${r.sourceName}`)), { add: "Add a review", blank: { quote: "", author: "", sourceName: "Google Maps", added: true, show: false },
      intro: d.reviews.some((r) => !r.added) ? "Reviews we found are your customers' own words, so they can be hidden but not edited." : "Copy a good review from your Google Maps page, or anywhere else customers write about you." }),
    d.rating && el("section", {}, el("h2", {}, "Rating"), entry(d.rating, el("p", { className: "field" }, `${d.rating.value} out of 5${d.rating.count ? `, ${d.rating.count} reviews` : ""} (${d.rating.sourceName})`))),
    list("Contact", d.contacts, (c) => [
      el("label", { className: "field" }, el("span", {}, "Type"), el("select", { onchange: (e) => { c.type = e.target.value; changed(); } }, Object.entries(CONTACTS).map(([k, v]) => el("option", { value: k, selected: c.type === k }, v)))),
      input("Details", c, "value", { max: 400 })], { add: "Add a contact", blank: { type: "phone", value: "" } }),
    hoursSection(),
    list("Links", d.links, (l) => [input("Label", l, "label", { max: 80 }), input("Address", l, "url", { max: 2000 })], { add: "Add a link", blank: { label: "", url: "https://" } }),
    photos,
    fromGoogle(),
    el("section", {}, el("h2", {}, "Look"),
      el("div", { className: "looks" }, Object.entries(LOOKS).map(([k, v]) => el("label", {}, el("input", { type: "radio", name: "look", checked: d.look === k, onchange: () => { d.look = k; changed(); } }), patch(el("div", { className: `mini ${k}` }), { name: d.displayName, category: d.category, profession: d.profession, accent: d.accent, count: 4, columns: 4 }), v))),
      el("label", { className: "field" }, el("span", {}, "Colour"), el("input", { type: "color", value: d.accent, oninput: (e) => { d.accent = e.target.value; panel.querySelectorAll(".mini").forEach((m) => m.style.setProperty("--accent", d.accent)); changed(); } }))),
    el("div", { className: "publish" }, el("h2", {}, "Ready?"),
      el("label", { className: "check field" }, agree, "This is my business, or I have permission to publish this."),
      el("div", { className: "row" },
        el("button", { className: "go", onclick: attempt(async () => live((await api(`projects/${p.id}/publish`, "POST", { consent: agree.checked })).url)) }, "Publish"),
        el("button", { className: "plain", onclick: attempt(async () => location.assign(`/api/projects/${p.id}/download`)) }, "Download")),
      publishing, result),
    el("div", { className: "row" }, el("button", { className: "link", onclick: () => restart(p.input) }, "Start again"),
      el("button", { className: "link", onclick: async () => { if (confirm("Delete this website and everything we collected? This can't be undone.")) { try { await api(`projects/${p.id}`, "DELETE"); unsaved = false; restart(); } catch (e) { publishing.textContent = e.message; } } } }, "Delete everything")));

  /** The map, and photos the business itself put on Google Maps. */
  function fromGoogle() {
    const tick = (label, on, set) => el("label", { className: "check field" }, el("input", { type: "checkbox", checked: on, onchange: (e) => { set(e.target.checked); changed(); } }), label);
    return el("section", {}, el("h2", {}, "Google Maps"),
      tick("Show a map of your address", d.showMap ?? true, (v) => { d.showMap = v; }),
      (d.googlePhotos ?? []).length ? el("div", { className: "thumbs" }, d.googlePhotos.map((g, n) => el("div", {}, el("img", { src: g.url ?? `/api/projects/${p.id}/photo/${n}`, alt: `Your Google Maps photo ${n + 1}` }), tick("Show", g.show, (v) => { g.show = v; }))))
        : el("p", { className: "hint field" }, "Photos you have added to your Google Maps listing appear here when we can find them."));
  }

  function hoursSection() {
    const text = { rows: d.hours.rows.map((r) => `${r.days}: ${r.time}`).join("\n") };
    const field = input("One line per day, like “Monday: 10:00 to 18:00”", text, "rows", { long: true, max: 2500 });
    field.addEventListener("input", () => {
      d.hours.rows = text.rows.split("\n").filter((l) => l.includes(":")).slice(0, 14).map((l) => { const i = l.indexOf(":"); return { days: l.slice(0, i).trim().slice(0, 60), time: l.slice(i + 1).trim().slice(0, 120) }; });
    });
    if (!d.hours.rows.length) Object.assign(d.hours, { show: true, checked: true });
    return el("section", {}, el("h2", {}, "Opening hours"), entry(d.hours, field));
  }
  show(el("div", { className: "editor" }, panel, el("div", { className: "preview" }, frame)));
}

/** Resizes a photo in the browser so uploads stay small. */
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = el("canvas", { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

// ---------- Moving between steps ----------
let current = "";
function restart(input, message) {
  current = "";
  history.pushState(null, "", location.pathname);
  askWho(input, message);
}
async function load(id) {
  current = id;
  try {
    const p = await api(`projects/${id}`);
    if (current !== id) return;
    if (p.status === "searching" || p.status === "building") { waiting(p); setTimeout(() => current === id && load(id), 1500); }
    else if (p.status === "choosing") choose(p);
    else if (p.status === "ready") edit(p);
    else restart(p.input, p.error);
  } catch (e) {
    if (e.status === 404) restart({}, "We could not find that website. It may have been deleted.");
    else setTimeout(() => current === id && load(id), 4000);
  }
}
const route = () => { const id = location.hash.slice(1); if (id) load(id); else { current = ""; askWho(); } };
addEventListener("hashchange", route);
addEventListener("popstate", () => { if (!location.hash) route(); });
api("config").then((c) => {
  document.getElementById("demo").hidden = !c.demo;
  if (!c.user) return;
  const who = document.getElementById("who");
  who.lastElementChild.append(c.user, el("button", { className: "link", onclick: async () => { await fetch("/auth/logout", { method: "POST" }); document.body.replaceChildren(el("p", { className: "step" }, "You are signed out. ", el("a", { href: "/auth/login" }, "Sign in again"))); } }, "Sign out"));
}).catch(() => {});
route();
