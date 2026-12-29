/** Web search and page reading through Tavily: https://docs.tavily.com */
export interface Page { url: string; title: string; text: string }
export interface Web {
  search(query: string, site: string | null): Promise<Page[]>;
  read(urls: string[]): Promise<{ pages: Page[]; failed: string[] }>;
}

/** The key or plan is the problem, so trying other searches will not help. */
export class TavilyAccountError extends Error {}

const PAGE_LIMIT = 12_000;
const cut = (t: string) => (t.length > PAGE_LIMIT ? `${t.slice(0, PAGE_LIMIT)}\n[page cut here, it was longer]` : t);

async function post(path: string, body: object): Promise<any> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new TavilyAccountError("TAVILY_API_KEY is not set");
  const res = await fetch(`https://api.tavily.com/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  if (res.ok) return res.json();
  const message = `Tavily ${res.status}: ${(await res.text()).slice(0, 300)}`;
  // 401 bad key, 403 not allowed, 432 and 433 plan or spending limit reached.
  throw [401, 403, 432, 433].includes(res.status) ? new TavilyAccountError(message) : new Error(message);
}

export const tavily: Web = {
  async search(query, site) {
    const r = await post("search", { query, search_depth: "advanced", max_results: 5, ...(site && { include_domains: [site] }) });
    return (r.results ?? []).map((x: any) => ({ url: x.url, title: x.title ?? "", text: cut(x.content ?? "") }));
  },
  async read(urls) {
    const r = await post("extract", { urls, extract_depth: "advanced", format: "markdown", timeout: 45 });
    return {
      pages: (r.results ?? []).map((x: any) => ({ url: x.url, title: x.title ?? "", text: cut(x.raw_content ?? "") })),
      failed: (r.failed_results ?? []).map((x: any) => x.url),
    };
  },
};
