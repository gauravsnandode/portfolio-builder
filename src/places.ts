/** Google Places API (New). Optional: without a key the engine relies on web search alone. */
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
  reviews: { quote: string; author: string; url: string }[];
}

const BASE = ["id", "displayName", "formattedAddress", "googleMapsUri", "primaryTypeDisplayName"];
const DETAIL = [...BASE, "internationalPhoneNumber", "websiteUri", "rating", "userRatingCount", "regularOpeningHours", "reviews"];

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
      })),
  };
}

const enabled = () => Boolean(process.env.GOOGLE_MAPS_API_KEY);

export async function searchPlaces(query: string): Promise<Place[]> {
  if (!enabled()) return [];
  const r = await call("places:searchText", BASE.map((f) => `places.${f}`).join(","), { textQuery: query, pageSize: 5 });
  return (r.places ?? []).map(toPlace);
}

export async function getPlace(id: string): Promise<Place | null> {
  if (!enabled()) return null;
  return toPlace(await call(`places/${encodeURIComponent(id)}`, DETAIL.join(",")));
}
