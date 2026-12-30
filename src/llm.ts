import OpenAI from "openai";
import { z } from "zod";
import { type Page, tavily, TavilyAccountError, type Web } from "./tavily.ts";

/** Works with any provider that offers an OpenAI-compatible chat API with tool calling. */
type Params = OpenAI.Chat.ChatCompletionCreateParamsNonStreaming;
type ToolCall = OpenAI.Chat.ChatCompletionMessageToolCall;

/** Pages that were really returned to the model. Built from Tavily's replies, never from model text. */
export interface Evidence { urls: Set<string>; text: string }

export interface Ask {
  system: string;
  prompt: string;
  /** How many searches and page reads are allowed. Leave out for no web access. */
  web?: { searches: number; reads: number };
  onStep?: (step: string) => void;
}

/** Sends one request. Swapped for a fake in tests. */
export type Send = (params: Omit<Params, "model">) => Promise<OpenAI.Chat.ChatCompletion>;

export class SetupError extends Error {}

const ATTEMPTS = 8;
/** Busy, broken or silent: worth trying again. Anything else is a real error. */
const isTemporary = (e: unknown) => e instanceof OpenAI.APIConnectionError || (e instanceof OpenAI.APIError && (e.status === 429 || (e.status ?? 0) >= 500));

/** Free plans say when to come back, e.g. "Please retry in 22.6s". */
const askedWait = (e: unknown) => Math.min(60_000, Number((e as Error).message.match(/retry in ([\d.]+)s/i)?.[1] ?? 0) * 1000);

/** Tries each model in turn, so one overloaded model does not hold everything up. */
export async function withBackups<T>(models: string[], call: (model: string) => Promise<T>, pause = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<T> {
  let soonest = Infinity;
  for (let attempt = 1; ; attempt++) {
    const model = models[(attempt - 1) % models.length]!;
    try {
      return await call(model);
    } catch (e) {
      if (!isTemporary(e) || attempt >= ATTEMPTS) throw e;
      console.warn(`[llm] ${model}: ${(e as Error).message.slice(0, 80)} (attempt ${attempt} of ${ATTEMPTS})`);
      soonest = Math.min(soonest, askedWait(e));
      // Wait only after every model has had a turn: 1s, 2s, 4s… or until the first one says it is free.
      if (attempt % models.length === 0) { await pause(Math.max(soonest, 1000 * 2 ** Math.min(4, attempt / models.length - 1))); soonest = Infinity; }
    }
  }
}

const SILENCE_MS = 90_000; // some models send nothing while they think
const TOTAL_MS = 6 * 60_000;

/**
 * Joins streamed pieces into one reply. The library's own helper rejects Gemini, which sends whole
 * tool calls without an index. Unknown fields are kept, because Gemini needs its own sent back.
 */
async function assemble(stream: AsyncIterable<OpenAI.Chat.ChatCompletionChunk>, onPiece: () => void): Promise<OpenAI.Chat.ChatCompletion> {
  const message: Record<string, any> = { role: "assistant", content: null };
  const calls: Record<string, any>[] = [];
  let finish: string | null = null, model = "", usage: unknown;
  for await (const piece of stream) {
    onPiece();
    model = piece.model || model;
    usage = piece.usage ?? usage;
    const choice = piece.choices?.[0];
    if (!choice) continue;
    finish = choice.finish_reason ?? finish;
    const { content, refusal, tool_calls, role: _role, ...extra } = choice.delta ?? {};
    Object.assign(message, extra);
    if (content) message.content = (message.content ?? "") + content;
    if (refusal) message.refusal = (message.refusal ?? "") + refusal;
    for (const { index, function: fn, ...rest } of tool_calls ?? []) {
      const at = (index as number | undefined) ?? (rest.id || fn?.name ? calls.length : calls.length - 1);
      const call = (calls[at] ??= { type: "function", function: { name: "", arguments: "" } });
      for (const [k, v] of Object.entries(rest)) if (v) call[k] = v;
      if (fn?.name) call.function.name = fn.name;
      call.function.arguments += fn?.arguments ?? "";
    }
  }
  if (!finish) throw new OpenAI.APIConnectionError({ message: "The reply was cut off" });
  if (calls.length) message.tool_calls = calls.filter(Boolean).map((c, i) => ({ ...c, id: c.id || `call_${i}` }));
  return { model, usage, choices: [{ index: 0, finish_reason: finish, message }] } as unknown as OpenAI.Chat.ChatCompletion;
}

/** Streams the reply, so a slow answer is left to finish and only a silent one is given up on. */
export async function complete(client: OpenAI, params: Params, silenceMs = SILENCE_MS): Promise<OpenAI.Chat.ChatCompletion> {
  const stop = new AbortController();
  let silence = setTimeout(() => stop.abort(), silenceMs);
  const total = setTimeout(() => stop.abort(), TOTAL_MS);
  try {
    const stream = await client.chat.completions.create({ ...params, stream: true, stream_options: { include_usage: true } }, { signal: stop.signal });
    const reply = await assemble(stream, () => { clearTimeout(silence); silence = setTimeout(() => stop.abort(), silenceMs); });
    if (stop.signal.aborted) throw new Error("aborted"); // an aborted stream can end without an error
    return reply;
  } catch (e) {
    if (stop.signal.aborted) throw new OpenAI.APIConnectionTimeoutError({ message: "No answer in time" });
    throw e;
  } finally {
    clearTimeout(silence);
    clearTimeout(total);
  }
}

let client: OpenAI | undefined;
const sendToProvider: Send = async (params) => {
  const { LLM_API_KEY: apiKey, LLM_BASE_URL: baseURL, LLM_MODEL = "", LLM_REASONING_EFFORT: effort } = process.env;
  const models = LLM_MODEL.split(",").map((m) => m.trim()).filter(Boolean);
  if (!apiKey || !baseURL || !models.length) throw new SetupError("Set LLM_BASE_URL, LLM_MODEL and LLM_API_KEY in .env");
  // People often paste the full endpoint; the client adds /chat/completions itself.
  client ??= new OpenAI({ apiKey, baseURL: baseURL.replace(/\/chat\/completions\/?$/, ""), maxRetries: 0 });
  return withBackups(models, (model) => complete(client!, { ...params, model, ...(effort && { reasoning_effort: effort as Params["reasoning_effort"] }) }));
};

const SearchInput = z.object({ query: z.string().min(1), site: z.string().nullish() });
const ReadInput = z.object({ urls: z.array(z.string().regex(/^https?:\/\//i)).min(1) });
const TOOLS: OpenAI.Chat.ChatCompletionTool[] = [
  { type: "function", function: {
    name: "web_search",
    description: "Search the web. Returns page addresses, titles and the most relevant extracts. Set site to a domain such as practo.com to search only that site.",
    parameters: { type: "object", properties: { query: { type: "string" }, site: { type: "string", description: "Optional domain to search within" } }, required: ["query"] },
  } },
  { type: "function", function: {
    name: "read_pages",
    description: "Read the full text of up to 5 web pages by address. Social networks often refuse; if one fails, search that site instead.",
    parameters: { type: "object", properties: { urls: { type: "array", items: { type: "string" } } }, required: ["urls"] },
  } },
];

const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "a page"; } };
const list = (pages: Page[]) => JSON.stringify(pages, null, 1);

export function makeLlm(send: Send = sendToProvider, web: Web = tavily) {
  async function ask(params: Omit<Params, "model">) {
    const started = Date.now();
    const reply = await send(params);
    const choice = reply.choices?.[0];
    console.log(`[llm] ${reply.model} in=${reply.usage?.prompt_tokens} out=${reply.usage?.completion_tokens} finish=${choice?.finish_reason} ${Math.round((Date.now() - started) / 1000)}s`);
    if (!choice) throw new Error("The model sent an empty reply");
    if (choice.message.refusal || !["stop", "tool_calls"].includes(choice.finish_reason)) throw new Error(`The model stopped early: ${choice.message.refusal ?? choice.finish_reason}`);
    return choice.message;
  }

  /** Lets the model search and read until it writes its notes. */
  async function text(q: Ask): Promise<{ text: string; evidence: Evidence }> {
    const evidence: Evidence = { urls: new Set(), text: "" };
    const left = { searches: q.web?.searches ?? 0, reads: q.web?.reads ?? 0 };
    let worked = 0;
    let lastError: unknown;

    const remember = (pages: Page[]) => {
      worked++;
      for (const p of pages) { evidence.urls.add(p.url); evidence.text += `${p.text}\n`; }
    };

    async function useTool(call: ToolCall): Promise<string> {
      if (call.type !== "function") return "Unknown tool.";
      try {
        const input: unknown = JSON.parse(call.function.arguments);
        if (call.function.name === "web_search") {
          const { query, site } = SearchInput.parse(input);
          if (left.searches-- <= 0) return "No searches left. Finish with what you have.";
          q.onStep?.(`Searching “${query}”${site ? ` on ${site}` : ""}`);
          const pages = await web.search(query, site || null);
          remember(pages);
          return pages.length ? list(pages) : "No results.";
        }
        if (call.function.name === "read_pages") {
          const urls = ReadInput.parse(input).urls.slice(0, Math.min(5, Math.max(0, left.reads)));
          if (!urls.length) return "No page reads left. Finish with what you have.";
          left.reads -= urls.length;
          q.onStep?.(`Reading ${[...new Set(urls.map(hostOf))].join(", ")}`);
          const { pages, failed } = await web.read(urls);
          remember(pages);
          return `Read ${pages.length} of ${urls.length}.${failed.length ? ` Could not open: ${failed.join(" ")}` : ""}\n${list(pages)}`;
        }
        return "Unknown tool.";
      } catch (e) {
        if (e instanceof TavilyAccountError) throw e;
        console.error("[web]", e);
        lastError = e;
        return `Error: ${e instanceof Error ? e.message : "that did not work"}`;
      }
    }

    const messages: Params["messages"] = [{ role: "system", content: q.system }, { role: "user", content: q.prompt }];
    for (let turn = 0; turn < 30; turn++) {
      const message = await ask({ messages, ...(q.web && { tools: TOOLS }) });
      if (message.tool_calls?.length) {
        const calls = message.tool_calls;
        const results = await Promise.all(calls.map(useTool));
        // Send the reply back untouched: some providers attach data to it that they need returned.
        messages.push(message, ...calls.map((c, i) => ({ role: "tool" as const, tool_call_id: c.id, content: results[i]! })));
        continue;
      }
      // "Search was down" must not look like "you are not online".
      if (lastError && worked === 0) throw lastError;
      if (q.web) console.log(`[tavily] searches=${q.web.searches - Math.max(0, left.searches)} pages=${q.web.reads - left.reads}`);
      return { text: message.content ?? "", evidence };
    }
    throw new Error("The model did not finish its research");
  }

  /** Asks for JSON in a given shape. Falls back for providers without schema support, and allows one correction. */
  async function json<S extends z.ZodType>(q: Pick<Ask, "system" | "prompt">, schema: S): Promise<z.infer<S>> {
    const shape = z.toJSONSchema(schema);
    const formats: Params["response_format"][] = [
      { type: "json_schema", json_schema: { name: "reply", strict: true, schema: shape } },
      { type: "json_object" },
    ];
    const messages: Params["messages"] = [
      { role: "system", content: `${q.system}\n\nReply with one JSON object and nothing else, matching this JSON Schema:\n${JSON.stringify(shape)}` },
      { role: "user", content: q.prompt },
    ];
    for (let attempt = 0; ; attempt++) {
      let message;
      try {
        message = await ask({ messages, response_format: formats[0] });
      } catch (e) {
        if (!(e instanceof OpenAI.BadRequestError) || formats.length < 2 || /api.?key/i.test(e.message)) throw e;
        formats.shift();
        message = await ask({ messages, response_format: formats[0] });
      }
      const content = (message.content ?? "").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
      try {
        return schema.parse(JSON.parse(content));
      } catch (e) {
        if (attempt >= 1) throw e;
        messages.push(message, { role: "user", content: `That did not match the schema: ${e instanceof Error ? e.message.slice(0, 1500) : ""}\nSend the corrected JSON object only.` });
      }
    }
  }

  return { text, json };
}
export type Llm = ReturnType<typeof makeLlm>;
