import { PALETTES } from "../public/tiles.js";
import type { Evidence } from "./llm.ts";
import type { Place } from "./places.ts";
import type { Category, Draft, Look, Profile } from "./schema.ts";

/** Default look for each line of work. The owner can change it in the editor. */
export const STYLE: Record<Category, { look: Look; accent: string }> = {
  health: { look: "calm", accent: PALETTES.health.accent },
  education: { look: "calm", accent: PALETTES.education.accent },
  fitness: { look: "bold", accent: PALETTES.fitness.accent },
  trades: { look: "bold", accent: PALETTES.trades.accent },
  finance: { look: "ledger", accent: PALETTES.finance.accent },
  legal: { look: "ledger", accent: PALETTES.legal.accent },
  beauty: { look: "warm", accent: PALETTES.beauty.accent },
  food: { look: "warm", accent: PALETTES.food.accent },
  other: { look: "warm", accent: PALETTES.other.accent },
};

const normUrl = (u: string) => u.trim().toLowerCase().replace(/^https?:\/\/(www\.|m\.)?/, "").replace(/#.*$/, "").replace(/\/+$/, "");
const normText = (t: string) => t.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
const isWeb = (u: string) => /^https?:\/\//i.test(u);

/**
 * Turns the model's draft into a profile, checking each claim against what was really read.
 * - An item whose source page was never seen is kept for the owner to look at, but hidden.
 * - A review must appear word for word in a page we read, otherwise it is hidden.
 * - Google Places data replaces the model's version of rating, reviews, hours and address.
 */
export function ground(draft: Draft, evidence: Evidence, place: Place | null, ownLinks: string[]): Profile {
  const seen = new Set([...evidence.urls].map(normUrl));
  const pageText = normText(evidence.text);
  const own = new Set(ownLinks.map(normUrl));

  const mark = (source: string | null, ok = true) => {
    const checked = ok && source !== null && isWeb(source) && seen.has(normUrl(source));
    return { source: source && isWeb(source) ? source : null, checked, show: checked };
  };
  const fromPlace = { source: place?.mapsUrl || null, checked: true, show: true };

  let reviews = draft.reviews.map((r) => {
    const quote = normText(r.quote);
    return { ...r, ...mark(r.source, quote.length > 0 && pageText.includes(quote)) };
  });
  const contacts = draft.contacts.map((c) => ({ ...c, ...mark(c.source) }));
  let rating: Profile["rating"] = draft.rating && { ...draft.rating, ...mark(draft.rating.source) };
  if (rating && (rating.value <= 0 || rating.value > 5)) rating = null;
  let hours: Profile["hours"] = { rows: draft.hours.slice(0, 14), ...mark(draft.hoursSource) };

  if (place) {
    // The first three good reviews, in Google's order, are shown. The owner can switch on the others.
    const top = place.reviews.filter((r) => r.stars >= 4).slice(0, 3);
    const quotes = new Set(place.reviews.map((r) => normText(r.quote)));
    reviews = [
      ...place.reviews.map((r) => ({ quote: r.quote, author: r.author, sourceName: "Google Maps", ...fromPlace, source: r.url || fromPlace.source, show: top.includes(r) })),
      ...reviews.filter((r) => !quotes.has(normText(r.quote))),
    ];
    if (place.rating !== null) rating = { value: place.rating, count: place.ratingCount, sourceName: "Google Maps", ...fromPlace };
    if (place.hours.length) hours = { rows: place.hours, ...fromPlace };
    const digits = (v: string) => v.replace(/\D/g, "").slice(-10);
    const add = (type: "phone" | "address", value: string | null) => {
      if (!value) return;
      const dup = contacts.findIndex((c) => c.type === type && (type === "address" || digits(c.value) === digits(value)));
      if (dup >= 0) contacts.splice(dup, 1);
      contacts.unshift({ type, value, ...fromPlace });
    };
    add("address", place.address);
    add("phone", place.phone);
  }

  const cut = (t: string, n: number) => t.slice(0, n);
  return {
    displayName: cut(draft.displayName, 120) || "My business",
    profession: cut(draft.profession, 120),
    category: draft.category,
    ...STYLE[draft.category],
    headline: cut(draft.headline, 300),
    about: draft.about.slice(0, 6).map((p) => cut(p, 2000)),
    servicesTitle: cut(draft.servicesTitle, 80) || "Services",
    ctaLabel: cut(draft.ctaLabel, 40) || "Get in touch",
    services: draft.services.slice(0, 24).map((x) => ({ name: cut(x.name, 120), description: cut(x.description, 500), ...mark(x.source) })),
    suggestedServices: draft.suggestedServices.slice(0, 12).map((x) => cut(x, 120)),
    credentials: draft.credentials.slice(0, 24).map((x) => ({ text: cut(x.text, 300), ...mark(x.source) })),
    // Quotes are dropped rather than shortened, so nobody's words get cut.
    reviews: reviews.filter((r) => r.quote.length <= 3000).slice(0, 16).map((r) => ({ ...r, author: cut(r.author, 120), sourceName: cut(r.sourceName, 80) })),
    rating,
    contacts: contacts.slice(0, 16).map((c) => ({ ...c, value: cut(c.value, 400) })),
    hours,
    links: draft.links.filter((l) => isWeb(l.url)).slice(0, 16).map((l) => {
      const checked = seen.has(normUrl(l.url)) || own.has(normUrl(l.url));
      return { label: cut(l.label, 80), url: l.url, source: l.url, checked, show: checked };
    }),
    mapsUrl: place?.mapsUrl || null,
    placeId: place?.id ?? null,
    showMap: true,
    googlePhotos: (place?.photos ?? []).map((x) => ({ author: cut(x.author, 200), authorUrl: cut(x.authorUrl, 2000), ...(x.url && { url: x.url }), show: true })),
    photo: null,
    gallery: [],
    gaps: draft.gaps.slice(0, 12).map((g) => cut(g, 300)),
  };
}
