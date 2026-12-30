import { z } from "zod";

export const CATEGORIES = ["health", "fitness", "finance", "legal", "beauty", "food", "education", "trades", "other"] as const;
export const LOOKS = ["calm", "bold", "ledger", "warm"] as const;
export const CONTACT_TYPES = ["phone", "whatsapp", "email", "address", "booking"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Look = (typeof LOOKS)[number];

/** What the visitor types. Only the name is required. */
export const Input = z.object({
  name: z.string().trim().min(2).max(120),
  domain: z.string().trim().max(120).default(""),
  place: z.string().trim().max(120).default(""),
  links: z.array(z.string().trim().max(500).regex(/^https?:\/\//i)).max(8).default([]),
});
export type Input = z.infer<typeof Input>;

/** A person or business the search found that might be the visitor. */
const candidateFields = {
  name: z.string(),
  profession: z.string(),
  place: z.string(),
  summary: z.string(),
  links: z.array(z.string()),
  placeId: z.string().nullable(),
};
export const Candidate = z.object(candidateFields);
export type Candidate = z.infer<typeof Candidate>;
export const Candidates = z.object({ candidates: z.array(Candidate) });

/** What the model writes. Every factual item carries the page it came from. */
export const Draft = z.object({
  displayName: z.string(),
  profession: z.string(),
  category: z.enum(CATEGORIES),
  headline: z.string(),
  about: z.array(z.string()),
  servicesTitle: z.string(),
  ctaLabel: z.string(),
  services: z.array(z.object({ name: z.string(), description: z.string(), source: z.string().nullable() })),
  suggestedServices: z.array(z.string()),
  credentials: z.array(z.object({ text: z.string(), source: z.string().nullable() })),
  reviews: z.array(z.object({ quote: z.string(), author: z.string(), sourceName: z.string(), source: z.string().nullable() })),
  rating: z.object({ value: z.number(), count: z.number().nullable(), sourceName: z.string(), source: z.string().nullable() }).nullable(),
  contacts: z.array(z.object({ type: z.enum(CONTACT_TYPES), value: z.string(), source: z.string().nullable() })),
  hours: z.array(z.object({ days: z.string(), time: z.string() })),
  hoursSource: z.string().nullable(),
  links: z.array(z.object({ label: z.string(), url: z.string() })),
  gaps: z.array(z.string()),
});
export type Draft = z.infer<typeof Draft>;

/** What we store, edit and render. `show` decides if an item appears on the site. */
const s = (max: number) => z.string().max(max);
const item = { show: z.boolean(), checked: z.boolean(), source: s(2000).nullable() };
const image = z.string().max(3_000_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/);
export const Profile = z.object({
  displayName: s(120).min(1),
  profession: s(120),
  category: z.enum(CATEGORIES),
  look: z.enum(LOOKS),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  headline: s(300),
  about: z.array(s(2000)).max(6),
  servicesTitle: s(80),
  ctaLabel: s(40),
  services: z.array(z.object({ name: s(120), description: s(500), ...item })).max(24),
  suggestedServices: z.array(s(120)).max(12),
  credentials: z.array(z.object({ text: s(300), ...item })).max(24),
  reviews: z.array(z.object({ quote: s(3000), author: s(120), sourceName: s(80), /** Typed in by the owner, so it stays editable. */ added: z.boolean().optional(), ...item })).max(16),
  rating: z.object({ value: z.number().min(0).max(10), count: z.number().nullable(), sourceName: s(80), ...item }).nullable(),
  contacts: z.array(z.object({ type: z.enum(CONTACT_TYPES), value: s(400), ...item })).max(16),
  hours: z.object({ rows: z.array(z.object({ days: s(60), time: s(120) })).max(14), ...item }),
  links: z.array(z.object({ label: s(80), url: s(2000), ...item })).max(16),
  mapsUrl: s(2000).nullable(),
  /** Google's id for the business. Its photos are loaded from Google on each view, never stored. */
  placeId: s(300).nullable().default(null),
  showMap: z.boolean().default(true),
  googlePhotos: z.array(z.object({ author: s(200), authorUrl: s(2000), url: s(2000).regex(/^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//).optional(), show: z.boolean() })).max(2).default([]),
  photo: image.nullable(),
  gallery: z.array(image).max(6),
  gaps: z.array(s(300)).max(12),
});
export type Profile = z.infer<typeof Profile>;
