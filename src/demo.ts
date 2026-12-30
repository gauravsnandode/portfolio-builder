import { setTimeout as wait } from "node:timers/promises";
import type { Engine } from "./engine.ts";
import { ground } from "./ground.ts";
import type { Draft } from "./schema.ts";

/** Made-up people for trying the product without an API key. Nothing here is searched. */
const SRC = "https://example.com/listing";
const base = { source: SRC };
const contacts = (phone: string, address: string): Draft["contacts"] => [
  { type: "phone", value: phone, ...base }, { type: "address", value: address, ...base }, { type: "email", value: "hello@example.com", source: "https://example.com/old-page" },
];
const review = (quote: string, author: string) => ({ quote, author, sourceName: "Sample listing", ...base });
const common = {
  links: [{ label: "Instagram", url: "https://example.com/instagram" }],
  hoursSource: SRC,
  gaps: ["Add a photo of yourself. People like to see who they will meet.", "Add your WhatsApp number so customers can message you."],
};

const samples: Record<"health" | "doctor" | "physio" | "fitness" | "finance" | "food", Omit<Draft, "displayName">> = {
  health: {
    ...common, category: "health", profession: "Dentist", headline: "Gentle dental care for families, explained before it starts",
    about: ["A general dentist who sees adults and children for everything from check-ups to root canal treatment.", "Each visit starts with a conversation: what hurts, what the options are, and what each one costs."],
    servicesTitle: "Treatments", ctaLabel: "Book an appointment",
    services: [["Check-up and cleaning", "Examination, scaling and polishing, usually in one visit."], ["Root canal treatment", "Treats an infected tooth so it can be kept."], ["Children's dentistry", "Short, unhurried first visits for young children."], ["Crowns and bridges", "Repairs broken teeth and fills gaps."], ["Teeth whitening", "Done in the clinic after a check-up."]].map(([name, description]) => ({ name: name!, description: description!, ...base })),
    suggestedServices: ["Braces and aligners", "Dental implants", "Dentures"],
    credentials: [{ text: "BDS, 2011", ...base }, { text: "Registered with the state dental council", ...base }, { text: "Fellowship in implant dentistry", source: null }],
    reviews: [review("Explained the whole root canal before starting and I felt nothing. My daughter asks to go back.", "Sample patient A"), review("On time, clean clinic, and told me I did not need the treatment another place had quoted.", "Sample patient B"), { ...review("Best dentist ever!!", "Sample patient C"), source: null }],
    rating: { value: 4.8, count: 212, sourceName: "Sample listing", ...base },
    contacts: contacts("+91 00000 00000", "Baner, Pune"),
    hours: [{ days: "Monday to Friday", time: "10:00 to 19:30" }, { days: "Saturday", time: "10:00 to 14:00" }, { days: "Sunday", time: "Closed" }],
  },
  doctor: {
    ...common, category: "health", profession: "Family doctor", headline: "A family doctor who listens first and explains every step",
    about: ["Sees adults, children and older patients for everyday illness, check-ups and long-term conditions.", "You leave with a written plan: what to take, what to watch for, and when to come back."],
    servicesTitle: "How I can help", ctaLabel: "Book an appointment",
    services: [["General consultation", "Fever, infections, pain and other everyday problems."], ["Health check-ups", "Blood pressure, blood sugar and a review of your reports."], ["Diabetes and blood pressure care", "Regular follow-up, with changes explained."], ["Child health", "Growth checks and vaccinations."]].map(([name, description]) => ({ name: name!, description: description!, ...base })),
    suggestedServices: ["Home visits", "Video consultation"],
    credentials: [{ text: "MBBS, 2009", ...base }, { text: "Registered with the state medical council", ...base }],
    reviews: [review("Read my old reports properly before saying a word. First time a doctor has done that.", "Sample patient A"), review("Clear about what was urgent and what could wait.", "Sample patient B")],
    rating: { value: 4.7, count: 164, sourceName: "Sample listing", ...base },
    contacts: contacts("+91 00000 00000", "Aundh, Pune"),
    hours: [{ days: "Monday to Saturday", time: "09:30 to 13:00, 17:30 to 20:30" }, { days: "Sunday", time: "Closed" }],
  },
  physio: {
    ...common, category: "health", profession: "Physiotherapist", headline: "Physiotherapy that gets you back to what you miss doing",
    about: ["Treats back and neck pain, sports injuries, and recovery after surgery.", "The first visit is an assessment. You go home knowing the cause, the plan, and two or three exercises to start."],
    servicesTitle: "Treatments", ctaLabel: "Book an assessment",
    services: [["Back and neck pain", "Hands-on treatment with exercises for home."], ["Sports injuries", "From the first week to a safe return to play."], ["Recovery after surgery", "Step-by-step work after knee, hip and shoulder operations."], ["Posture and desk pain", "A check of how you sit, and what to change."]].map(([name, description]) => ({ name: name!, description: description!, ...base })),
    suggestedServices: ["Home visits", "Dry needling"],
    credentials: [{ text: "Bachelor of Physiotherapy, 2013", ...base }, { text: "Eleven years in practice", ...base }],
    reviews: [review("I came in bent over and could not sit. By week three I was driving again.", "Sample patient A"), review("Short list of exercises that I really do every day.", "Sample patient B")],
    rating: { value: 4.9, count: 131, sourceName: "Sample listing", ...base },
    contacts: contacts("+91 00000 00000", "Kothrud, Pune"),
    hours: [{ days: "Monday to Saturday", time: "08:00 to 20:00" }],
  },
  fitness: {
    ...common, category: "fitness", profession: "Strength coach", headline: "Get strong. Stay strong. Start where you are.",
    about: ["Coaches beginners and returning lifters in small groups and one to one.", "Every plan starts with a movement check, then builds week by week with numbers you can see."],
    servicesTitle: "Training", ctaLabel: "Book a trial session",
    services: [["One-to-one coaching", "Three sessions a week with a written plan."], ["Small group strength", "Up to six people. Squat, press, pull, carry."], ["Online programming", "Weekly plan and video feedback on your lifts."]].map(([name, description]) => ({ name: name!, description: description!, ...base })),
    suggestedServices: ["Nutrition coaching", "Mobility classes"],
    credentials: [{ text: "Certified personal trainer", ...base }, { text: "Nine years coaching", ...base }],
    reviews: [review("I could not do one push-up in January. I did twelve in June.", "Sample client A"), review("He watches every rep. No phone, no shortcuts.", "Sample client B")],
    rating: { value: 4.9, count: 86, sourceName: "Sample listing", ...base },
    contacts: contacts("+91 00000 00000", "Kothrud, Pune"),
    hours: [{ days: "Monday to Saturday", time: "05:30 to 21:00" }],
  },
  finance: {
    ...common, category: "finance", profession: "Chartered accountant", headline: "Accounts and tax for small businesses that want no surprises",
    about: ["Works with shop owners, consultants and small companies on books, tax and compliance.", "Clients get a filing calendar at the start of the year and a reminder before each date."],
    servicesTitle: "What we handle", ctaLabel: "Arrange a consultation",
    services: [["Income tax returns", "For individuals, partnerships and companies."], ["GST registration and filing", "Monthly and quarterly returns, with reconciliation."], ["Bookkeeping", "Monthly books, closed by the tenth."], ["Company registration", "From name approval to the first bank account."]].map(([name, description]) => ({ name: name!, description: description!, ...base })),
    suggestedServices: ["Statutory audit", "Payroll"],
    credentials: [{ text: "Member of the national accounting institute since 2008", ...base }, { text: "In practice for sixteen years", ...base }],
    reviews: [review("Three years of messy GST returns sorted in a month. Every query answered in writing.", "Sample client A")],
    rating: { value: 4.7, count: 54, sourceName: "Sample listing", ...base },
    contacts: contacts("+91 00000 00000", "Shivajinagar, Pune"),
    hours: [{ days: "Monday to Friday", time: "10:00 to 18:00" }],
  },
  food: {
    ...common, category: "food", profession: "Home baker", headline: "Celebration cakes baked the morning you collect them",
    about: ["Bakes to order from a home kitchen: birthday cakes, tea loaves and festival boxes.", "Orders open on Mondays and close when the week is full."],
    servicesTitle: "What I bake", ctaLabel: "Order a cake",
    services: [["Birthday cakes", "From half a kilo, with or without egg."], ["Tea loaves", "Banana walnut, lemon, and orange almond."], ["Festival boxes", "Assorted bakes for Diwali and Christmas."]].map(([name, description]) => ({ name: name!, description: description!, ...base })),
    suggestedServices: ["Wedding cakes", "Baking classes"],
    credentials: [{ text: "Registered home food business", ...base }],
    reviews: [review("The orange almond loaf did not survive the drive home.", "Sample customer A"), review("Eggless and nobody could tell.", "Sample customer B")],
    rating: null, contacts: contacts("+91 00000 00000", "Aundh, Pune (collection only)"), hours: [],
  },
};

const pick = (domain: string): keyof typeof samples =>
  /physio|rehab/i.test(domain) ? "physio" : /doctor|physician|surgeon|clinic|\bdr\b/i.test(domain) ? "doctor" : /gym|fit|train|coach|yoga|sport/i.test(domain) ? "fitness" : /account|financ|tax|law|audit|\bca\b/i.test(domain) ? "finance" : /bak|cake|food|chef|cook|salon|shop|caf/i.test(domain) ? "food" : "health";

export const demoEngine: Engine = {
  async identify(input, step) {
    for (const s of [`Searching “${[input.name, input.domain, input.place].filter(Boolean).join(" ")}”`, "Reading example.com"]) { step(s); await wait(900); }
    const sample = samples[pick(input.domain)];
    const person = { name: input.name, links: [SRC], placeId: null };
    return [
      { ...person, profession: sample.profession, place: input.place || "Pune", summary: "Sample match. In the real product this describes what was found online, so you can tell it is you." },
      { ...person, profession: "Someone else with the same name", place: "Another city", summary: "Sample of a different person who shares the name.", links: [] },
    ];
  },
  async build(input, candidate, step) {
    for (const s of ["Reading example.com", "Searching for reviews", "Writing your website", "Checking every fact against its source"]) { step(s); await wait(900); }
    const sample = samples[pick(input.domain)];
    const empty = { services: [], credentials: [], reviews: [], rating: null, contacts: [], hours: [], links: [] };
    const draft: Draft = { displayName: input.name, ...sample, ...(!candidate && empty) };
    return ground(draft, { urls: new Set([SRC, common.links[0]!.url]), text: draft.reviews.map((r) => r.quote).join("\n") }, null, input.links);
  },
};
