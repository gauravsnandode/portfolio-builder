import * as serp from "./serpapi.ts";

/**
 * The business's Google Maps listing. Optional: without a key the engine relies on web search alone.
 * GOOGLE_MAPS_API_KEY uses Google's own Places API (New); otherwise SERPAPI_KEY reads the listing through SerpApi.
 */
export interface Place {
  id: string;
  name: string;
  type: string;
  address: string;
  phone: string | null;
  website: string | null;
  mapsUrl: string;
  rating: number | null;
  ratingCount: number | null;
  hours: { days: string; time: string }[];
  reviews: { quote: string; author: string; url: string; stars: number }[];
  /** Photos the business itself put on its listing. */
  photos: OwnerPhoto[];
}
/** `name` finds a fresh copy through Google's API. `url` is a direct address, which is what SerpApi gives. */
export interface OwnerPhoto { name: string; author: string; authorUrl: string; url?: string }

const BASE = ["id", "displayName", "formattedAddress", "googleMapsUri", "primaryTypeDisplayName"];
const DETAIL = [...BASE, "internationalPhoneNumber", "websiteUri", "rating", "userRatingCount", "regularOpeningHours", "reviews", "photos"];

async function call(path: string, fields: string, body?: object): Promise<any> {
  const res = await fetch(`https://places.googleapis.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GOOGLE_MAPS_API_KEY!, "x-goog-fieldmask": fields },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Google Places ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

/** The listing's first two photos credited to the business. Customers' photos are theirs, so they are left out. */
function ownerPhotos(p: any): OwnerPhoto[] {
  const plain = (t: unknown) => String(t ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const owner = plain(p.displayName?.text);
  return (p.photos ?? [])
    .map((x: any) => ({ name: x.name, author: x.authorAttributions?.[0]?.displayName ?? "", authorUrl: String(x.authorAttributions?.[0]?.uri ?? "").replace(/^\/\//, "https://") }))
    .filter((x: OwnerPhoto) => owner && plain(x.author) === owner)
    .slice(0, 2);
}

export function toPlace(p: any): Place {
  return {
    id: p.id,
    name: p.displayName?.text ?? "",
    type: p.primaryTypeDisplayName?.text ?? "",
    address: p.formattedAddress ?? "",
    phone: p.internationalPhoneNumber ?? null,
    website: p.websiteUri ?? null,
    mapsUrl: p.googleMapsUri ?? "",
    rating: p.rating ?? null,
    ratingCount: p.userRatingCount ?? null,
    hours: (p.regularOpeningHours?.weekdayDescriptions ?? []).map((line: string) => {
      const at = line.indexOf(":");
      return { days: line.slice(0, at), time: line.slice(at + 1).trim() };
    }),
    reviews: (p.reviews ?? [])
      .filter((r: any) => (r.originalText ?? r.text)?.text)
      .map((r: any) => ({
        quote: (r.originalText ?? r.text).text,
        author: r.authorAttribution?.displayName ?? "Google user",
        url: r.googleMapsUri ?? p.googleMapsUri ?? "",
        stars: r.rating ?? 0,
      })),
    photos: ownerPhotos(p),
  };
}

const enabled = () => Boolean(process.env.GOOGLE_MAPS_API_KEY);

export async function searchPlaces(query: string): Promise<Place[]> {
  if (!enabled()) return serp.enabled() ? serp.searchPlaces(query) : [];
  const r = await call("places:searchText", BASE.map((f) => `places.${f}`).join(","), { textQuery: query, pageSize: 5 });
  return (r.places ?? []).map(toPlace);
}

export async function getPlace(id: string): Promise<Place | null> {
  if (!enabled()) return serp.enabled() ? serp.getPlace(id) : null;
  return toPlace(await call(`places/${encodeURIComponent(id)}`, DETAIL.join(",")));
}

/**
 * A fresh, short-lived address for one of the owner's photos, or null.
 * Google does not allow photos to be stored, and their names expire, so this is looked up on every view.
 */
let day = "", views = 0;
export async function photoUrl(placeId: string, n: number): Promise<string | null> {
  const today = new Date().toISOString().slice(0, 10);
  if (day !== today) { day = today; views = 0; }
  if (!enabled() || ++views > Number(process.env.GOOGLE_PHOTO_VIEWS_PER_DAY ?? 500)) return null; // each view is billed
  const photo = ownerPhotos(await call(`places/${encodeURIComponent(placeId)}`, "displayName,photos"))[n];
  if (!photo) return null;
  const { photoUri } = await call(`${photo.name}/media?maxWidthPx=1200&skipHttpRedirect=true`, "*");
  return /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//.test(photoUri) ? photoUri : null;
}
