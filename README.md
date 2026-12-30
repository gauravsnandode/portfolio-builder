# Portfolio builder

Someone types their name (and, if they like, their work, city and links). The builder finds their public
presence, asks "is this you?", researches the match, and writes a website suited to their trade. They check it,
edit it, then publish or download it.

## Run

Needs Node 22.18 or newer.

```sh
npm install
npm run demo     # made-up people, no key needed
```

For real searches:

```sh
cp .env.example .env   # then add an AI model key and a Tavily key
npm start              # http://127.0.0.1:3000
```

The AI model can be any OpenAI-compatible service with tool calling; `.env.example` has settings for Google Gemini
(free plan available), OpenAI and OpenRouter. On Gemini's free plan Google may use what you send to improve its
products, so use a paid plan for real customers.

`npm test` runs the tests, `npm run typecheck` checks types. Neither calls a paid service.

## How it works

1. **Identify** (`src/engine.ts`): the AI model searches the web through Tavily (`src/tavily.ts`), plus Google Places if a key is set, and lists up to four matches.
2. **Confirm**: the visitor picks one. If none fit, only links they supplied are used. We never guess.
3. **Research, then write**: one request collects notes with a source for each fact; a second turns them into content.
4. **Check** (`src/ground.ts`): plain code compares the draft with the pages that were really read. Items from
   an unseen page, and reviews that are not word for word on a page, start hidden and are marked "could not confirm".
   This proves the page was read, not that the page supports the claim, so the owner's review still matters.
   The headline and About text are written by the model and are not checked automatically.
5. **Render** (`src/render.ts`, `src/site-css.ts`): a fixed template with four looks, chosen by trade. The model
   never writes HTML. The result is one file with no scripts.

Projects and published sites are stored in SQLite at `data/app.db`.

The tile artwork in `public/tiles.js` is shared by the builder and the finished sites: the trade picks the drawings and colours, the name picks the arrangement.

The help video on the first screen is recorded from demo mode by `scripts/record-help.mjs`. Run it again after changing the screens. The spoken lines are kept in `scripts/voice`.

## Limits

- Instagram, Facebook and Google Maps often block automated reading. A Google key covers Maps; for social
  profiles we usually get only what search engines show.
- With `GOOGLE_MAPS_API_KEY` set, a confirmed listing gives the rating, up to five reviews (three shown) and up to two photos
  that are credited to the business itself. Photos are looked up on Google at every view, because they may not be stored.
- Google's rules also forbid storing reviews and ratings, yet a published page keeps a copy of them. That is acceptable
  only for a demo: load them live, the way photos are, before launching.
- `SERPAPI_KEY` gives the same without a payment method (`src/serpapi.ts`), using about four of the 250 free monthly searches per website.
  SerpApi is an unofficial copy of Google Maps, and pages keep direct photo addresses that Google may change. Use it for demos.
- Owners can type in a review themselves. We cannot check those; the owner confirms each one is real before it shows.
- The map is Google's free embed, placed by address. Visitors' browsers contact Google to load it.
- Token use for every request is printed to the server log as `[llm] …`, and Tavily searches and page reads as `[tavily] …`.

## Before putting it on the public internet

Sign-in is for Coditas staff only (Potato), and each person sees only their own drafts. Anyone who signs in can
start paid searches (three at once at most), and the consent tick box does not prove identity. For real customers add
customer accounts, a per-user limit, and an ownership check such as a code sent to the listed phone number.
The server listens only on this computer unless `HOST` is set.

## Coditas Lab

`lab.yml` deploys this to https://portfolio-builder.coditas.net. Set the values listed under `secrets` in the lab UI.
Pushes to `main` deploy automatically. Data lives in `/srv/app/data`, which survives deploys.
