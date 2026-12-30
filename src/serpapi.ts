import type { OwnerPhoto, Place } from "./places.ts";

/** Google Maps listings through SerpApi. One website uses four searches: one to find the business, three to read it. */
export const enabled = () => Boolean(process.env.SERPAPI_KEY);

const BY_OWNER = "CgIgARICEAE"; // Google's "By owner" photo tab
const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

async function call(params: Record<string, string>): Promise<any> {
  // The address holds the key, so it must never end up in an error message.
  const res = await fetch(`https://serpapi.com/search.json?${new URLSearchParams({ ...params, hl: "en", api_key: process.env.SERPAPI_KEY! })}`, { signal: AbortSignal.timeout(20_000) });
  const data: any = await res.json().catch(() => ({}));
  if (data.error && /returned any results/i.test(data.error)) return {};
  if (!res.ok || data.error) throw new Error(`SerpApi ${res.status}: ${String(data.error ?? "no reason given").slice(0, 200)}`);
  console.log(`[serpapi] ${params.engine}`);
  return data;
}

export function toPlace(p: any, reviews: any[] = [], photos: any[] = []): Place {
  const mapsUrl = `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: p.title ?? "", query_place_id: p.place_id })}`;
  // Hours come as one object per day, starting from today.
  const hours = Object.entries(Object.assign({}, ...(Array.isArray(p.hours) ? p.hours : [])) as Record<string, string>)
    .filter(([day]) => DAYS.includes(day)).sort(([a], [b]) => DAYS.indexOf(a) - DAYS.indexOf(b));
  return {
    id: p.place_id,
    name: p.title ?? "",
    type: [p.type ?? []].flat()[0] ?? "",
    address: p.address ?? "",
    phone: p.phone ?? null,
    website: p.website ?? null,
    mapsUrl,
    rating: p.rating ?? null,
    ratingCount: p.reviews ?? null,
    hours: hours.map(([day, time]) => ({ days: day[0]!.toUpperCase() + day.slice(1), time })),
    reviews: reviews
      .map((r) => ({ quote: String(r.extracted_snippet?.original ?? r.snippet ?? "").trim(), author: r.user?.name ?? "Google user", url: r.link ?? mapsUrl, stars: r.rating ?? 0 }))
      .filter((r) => r.quote).slice(0, 8),
    photos: photos
      .filter((x) => !x.video && /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//.test(x.image ?? "")).slice(0, 2)
      .map((x): OwnerPhoto => ({ name: "", author: p.title ?? "", authorUrl: mapsUrl, url: x.image.replace(/=[^=/]*$/, "=w1200") })),
  };
}

export async function searchPlaces(query: string): Promise<Place[]> {
  const r = await call({ engine: "google_maps", type: "search", q: query });
  return (r.place_results ? [r.place_results] : (r.local_results ?? [])).filter((p: any) => p.place_id).slice(0, 5).map((p: any) => toPlace(p));
}

export async function getPlace(id: string): Promise<Place | null> {
  const extra = (work: Promise<any>) => work.catch((e) => { console.error("[serpapi]", e.message); return {}; });
  const reviews = extra(call({ engine: "google_maps_reviews", place_id: id }));
  const { place_results: p } = await call({ engine: "google_maps", place_id: id });
  if (!p?.data_id) return null;
  const photos = extra(call({ engine: "google_maps_photos", data_id: p.data_id, category_id: BY_OWNER }));
  return toPlace(p, (await reviews).reviews, (await photos).photos);
}
