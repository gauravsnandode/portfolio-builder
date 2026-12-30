import { PALETTES, tiles } from "../public/tiles.js";
import { html, raw } from "./html.ts";
import type { Look, Profile } from "./schema.ts";
import { SITE_CSS } from "./site-css.ts";

const FONTS: Record<Look, string> = {
  calm: "Gabarito:wght@500;700;800&family=Figtree:wght@400;500;600;700",
  bold: "Barlow+Condensed:wght@700;800&family=Barlow:wght@400;500;600",
  ledger: "Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,800&family=Source+Sans+3:wght@400;600",
  warm: "Young+Serif&family=Karla:wght@400;500;700",
};
const PAPER: Record<Look, string> = { calm: "#ffffff", bold: "#ffffff", ledger: "#ffffff", warm: "#ffffff" };

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
/** Text on the accent, and an accent dark enough to be read as text on the page. */
export function accentColors(accent: string, paper: string) {
  let text = accent;
  while (contrast(text, paper) < 5) text = "#" + rgb(text).map((v) => Math.floor(v * 0.9).toString(16).padStart(2, "0")).join("");
  return { on: contrast(accent, "#ffffff") >= contrast(accent, "#14171a") ? "#ffffff" : "#14171a", text };
}

const webUrl = (u: string | null | undefined) => (u && /^https?:\/\//i.test(u) ? u : null);
const out = (href: string, body: unknown, cls = "") => html`<a class="${cls}" href="${href}" target="_blank" rel="noopener">${body}</a>`;

/** `photos` is where Google photos are served from. A downloaded page has no server behind it, so it goes without. */
export function renderSite(p: Profile, photos = ""): string {
  const shown = <T extends { show: boolean }>(items: T[]) => items.filter((i) => i.show);
  const services = shown(p.services).filter((s) => s.name);
  const credentials = shown(p.credentials).filter((c) => c.text);
  const reviews = shown(p.reviews).filter((r) => r.quote);
  // The shortest review leads in large type. Nothing is ever cut to make it fit.
  const lead = reviews.filter((r) => r.quote.length <= 220).sort((a, b) => a.quote.length - b.quote.length)[0];
  const others = reviews.filter((r) => r !== lead);
  const contacts = shown(p.contacts).filter((c) => c.value);
  const links = shown(p.links).filter((l) => webUrl(l.url));
  const rating = p.rating?.show ? p.rating : null;
  const hours = p.hours.show ? p.hours.rows.filter((h) => h.days && h.time) : [];
  const about = p.about.filter(Boolean);
  const first = (t: string) => contacts.find((c) => c.type === t)?.value;

  const address = first("address");
  const phone = first("phone");
  const email = first("email");
  const booking = webUrl(first("booking"));
  const whatsapp = first("whatsapp")?.replace(/\D/g, "").replace(/^0+/, "");
  const directions = webUrl(p.mapsUrl) ?? (address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.displayName} ${address}`)}` : null);

  // Older drafts were saved before these existed.
  const google = (p.googlePhotos ?? []).map((g, n) => ({ ...g, src: g.url ?? (photos && `${photos}${n}`) })).filter((g) => g.show && g.src);
  const heroGoogle = p.photo ? undefined : google.shift();
  const hero = p.photo ?? heroGoogle?.src;
  const credit = (g: { author: string; authorUrl: string }) => html`<p class="credit">Photo: ${webUrl(g.authorUrl) ? out(g.authorUrl, g.author) : g.author}, Google Maps</p>`;
  // Only a confirmed listing is looked up by name. Otherwise the pin is the address alone.
  const map = address && (p.showMap ?? true) ? `https://www.google.com/maps?q=${encodeURIComponent(p.placeId ? `${p.displayName}, ${address}` : address)}&z=15&output=embed` : null;

  const actions = [
    booking && { label: "Book", href: booking },
    whatsapp && { label: "WhatsApp", href: `https://wa.me/${whatsapp}` },
    phone && { label: "Call", href: `tel:${phone.replace(/[^\d+]/g, "")}` },
    email && { label: "Email", href: `mailto:${email}` },
    directions && { label: "Directions", href: directions },
  ].filter((a) => !!a);
  const main = actions[0];
  const link = (href: string, body: unknown, cls: string) => (href.startsWith("http") ? out(href, body, cls) : html`<a class="${cls}" href="${href}">${body}</a>`);

  const ratingText = rating && html`<strong>${rating.value}</strong> out of 5${rating.count ? html`, from ${rating.count.toLocaleString("en")} reviews` : ""} on ${rating.sourceName}`;
  const glance = [
    rating && html`<div class="score"><dt>Rated</dt><dd>${ratingText}</dd></div>`,
    address && html`<div><dt>Find us</dt><dd>${address}</dd></div>`,
    phone && html`<div><dt>Call</dt><dd>${phone}</dd></div>`,
    credentials[0] && html`<div><dt>Background</dt><dd>${credentials[0].text}</dd></div>`,
  ].filter(Boolean);

  const nav = [
    services.length && ["services", p.servicesTitle],
    (about.length || credentials.length) && ["about", "About"],
    reviews.length && ["reviews", "Reviews"],
    map && ["find", "Find us"],
    ["contact", "Contact"],
  ].filter((n) => Array.isArray(n)) as [string, string][];

  const art = { name: p.displayName, category: p.category, profession: p.profession };
  // A photo takes nine of the sixteen squares. Without one, a single motif takes four.
  const patchwork = tiles({ ...art, count: hero ? 7 : 13 }).map(raw);
  const frieze = tiles({ ...art, name: `${p.displayName} frieze`, count: 14, columns: 14, letter: false }).map(raw);
  const corner = p.displayName.length % 4;
  const palette = PALETTES[p.category];
  const by = (r: (typeof reviews)[number]) => html`<figcaption>${r.author || "A customer"}${r.sourceName && html`, on ${webUrl(r.source) ? out(r.source!, r.sourceName) : r.sourceName}`}</figcaption>`;

  const paper = PAPER[p.look];
  const color = accentColors(p.accent, paper);
  const description = (about[0] ?? p.headline).slice(0, 155);
  const schemaOrg = JSON.stringify({
    "@context": "https://schema.org", "@type": "LocalBusiness", name: p.displayName, description,
    ...(address && { address }), ...(phone && { telephone: phone }), ...(email && { email }),
    ...(links.length && { sameAs: links.map((l) => l.url) }),
  }).replace(/</g, "\\u003c");

  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p.displayName}${p.profession ? ` | ${p.profession}` : ""}</title>
<meta name="description" content="${description}">
<meta property="og:title" content="${p.displayName}">
<meta property="og:description" content="${description}">
<meta name="theme-color" content="${p.accent}">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${raw(FONTS[p.look])}&display=swap">
<style>:root{--accent:${p.accent};--on-accent:${color.on};--accent-text:${color.text};--paper:${paper};--spark:${palette.spark};--tint:${palette.tint}}${raw(SITE_CSS)}</style>
<script type="application/ld+json">${raw(schemaOrg)}</script>
</head>
<body class="${p.look}">
<header class="top wrap">
  <a class="name" href="#top">${p.displayName}</a>
  <nav>${nav.map(([id, label]) => html`<a href="#${id}">${label}</a>`)}</nav>
</header>
<main id="top">
  <section class="hero${hero ? " has-photo" : ""}"><div class="wrap">
    <div class="pitch">
      ${p.profession && html`<p class="role">${p.profession}</p>`}
      <h1>${p.headline || p.displayName}</h1>
      ${main && html`<p class="actions">${link(main.href, p.ctaLabel, "button")}${actions[1] && link(actions[1].href, actions[1].label, "button quiet")}</p>`}
    </div>
    <div class="art"><div class="patchwork corner${corner}">${hero && html`<img src="${hero}" alt="${p.displayName}">`}${patchwork}</div>${heroGoogle && credit(heroGoogle)}</div>
  </div></section>
  ${glance.length > 0 && html`<div class="facts"><dl class="wrap">${glance}</dl></div>`}

  ${services.length > 0 && html`<section id="services" class="services"><div class="wrap">
    <h2>${p.servicesTitle}</h2>
    <ul>${services.map((s) => html`<li><h3>${s.name}</h3>${s.description && html`<p>${s.description}</p>`}</li>`)}</ul>
  </div></section>`}

  ${(about.length > 0 || credentials.length > 0) && html`<section id="about" class="about"><div class="wrap">
    <h2>About ${p.displayName}</h2>
    <div class="prose">${about.map((t) => html`<p>${t}</p>`)}</div>
    ${credentials.length > 0 && html`<ul class="credentials">${credentials.map((c) => html`<li>${c.text}</li>`)}</ul>`}
  </div></section>`}

  ${p.gallery.length > 0 && html`<section class="gallery"><div class="wrap">${p.gallery.map((g) => html`<img src="${g}" alt="" loading="lazy">`)}</div></section>`}

  ${reviews.length > 0 && html`<section id="reviews" class="reviews"><div class="wrap">
    <h2>What people say</h2>
    ${lead && html`<figure class="lead"><blockquote>${lead.quote}</blockquote>${by(lead)}</figure>`}
    <div class="quotes">${others.map((r) => html`<figure><blockquote>${r.quote}</blockquote>${by(r)}</figure>`)}</div>
  </div></section>`}

  ${(map || google.length > 0) && html`<section id="find" class="find"><div class="wrap">
    <h2>Find us</h2>
    <div class="where">
      ${map && html`<iframe src="${map}" title="Map showing ${address}" loading="lazy" allowfullscreen></iframe>`}
      ${google.map((g) => html`<div><img src="${g.src}" alt="${p.displayName}" loading="lazy">${credit(g)}</div>`)}
    </div>
  </div></section>`}

  <div class="frieze">${frieze}</div>
  <section id="contact" class="contact"><div class="wrap">
    <div>
      <h2>${p.ctaLabel}</h2>
      ${address && html`<p>${address}</p>`}
      ${phone && html`<p>${phone}</p>`}
      ${email && html`<p>${email}</p>`}
      <p class="actions">${actions.map((a) => link(a.href, a.label, "button"))}</p>
    </div>
    ${hours.length > 0 && html`<div><h3>Opening hours</h3><table>${hours.map((h) => html`<tr><th scope="row">${h.days}</th><td>${h.time}</td></tr>`)}</table></div>`}
  </div></section>
</main>
<footer class="wrap"><p>${p.displayName}</p>${links.length > 0 && html`<p class="links">${links.map((l) => out(l.url, l.label))}</p>`}</footer>
${actions.length > 0 && html`<div class="bar">${actions.slice(0, 3).map((a) => link(a.href, a.label, ""))}</div>`}
</body>
</html>`.toString();
}
