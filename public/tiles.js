/**
 * The patchwork: square tiles drawn from a person's trade, arranged by their name.
 * Used by the builder in the browser and by the server for the finished websites.
 * F and G are the two drawing colours, B is the tile's own background, S and Z are lines.
 */
const c = (x, y, r, k = "F") => `<circle cx="${x}" cy="${y}" r="${r}" class="${k}"/>`;
const r = (x, y, w, h, k = "F", rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" class="${k}"/>`;
const p = (d, k = "F") => `<path d="${d}" class="${k}"/>`;
const e = (x, y, rx, ry, turn, k = "F") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${turn} 50 50)" class="${k}"/>`;
const around = (n, f) => Array.from({ length: n }, (_, i) => f((360 / n) * i)).join("");
const at = (deg, d) => [50 + d * Math.cos((deg * Math.PI) / 180), 50 + d * Math.sin((deg * Math.PI) / 180)].map((v) => v.toFixed(1)).join(" ");
const star = (n, out, inn) => `M${Array.from({ length: n * 2 }, (_, i) => at((180 / n) * i - 90, i % 2 ? inn : out)).join("L")}Z`;

const leaf = p("M16 84C12 40 40 14 86 14c2 46-24 74-70 70Z") + p("M16 84 62 38", "Y");
const heart = p("M50 84C18 62 12 46 12 35a19 19 0 0 1 38-4 19 19 0 0 1 38 4c0 11-6 27-38 49Z");
const tooth = p("M25 18c9-7 17 1 25 1s16-8 25-1c12 9 7 28 2 38-4 10-4 28-12 28-8 0-7-22-15-22s-7 22-15 22c-8 0-8-18-12-28-5-10-10-29 2-38Z");
const bolt = p("M60 6 20 56h24l-6 38 42-54H54Z");
const sun = p(star(12, 44, 31)) + c(50, 50, 18, "G");

const plus = r(37, 14, 26, 72, "F", 6) + r(14, 37, 72, 26, "F", 6);
const pulse = p("M4 54h24l10-28 16 52 11-24h31", "S");
const smile = c(50, 50, 40) + c(37, 40, 5, "B") + c(63, 40, 5, "B") + p("M28 54a22 22 0 0 0 44 0Z", "B");
const stethoscope = p("M20 12v22a19 19 0 0 0 38 0V12", "S") + p("M39 53v10a21 21 0 0 0 42 0v-9", "S") + c(81, 44, 10, "G");
const stretch = c(27, 22, 10, "G") + p("M32 40 54 60H88M54 60 30 88M34 42 66 28", "S");

const SETS = {
  health: [heart, plus, pulse, c(50, 50, 42) + c(50, 50, 28, "B") + c(50, 50, 14, "G"), smile, leaf],
  doctor: [stethoscope, heart, `<g transform="rotate(-45 50 50)">${r(12, 32, 76, 36, "F", 18)}${p("M50 32h20a18 18 0 0 1 0 36H50Z", "G")}</g>`, plus, pulse, p("M35 32V18h30v14", "S") + r(10, 32, 80, 54, "F", 8) + r(44, 42, 12, 34, "B") + r(33, 53, 34, 12, "B")],
  physio: [stretch, [12, 27, 42, 57, 72].map((y, i) => r(26 + [0, 6, 9, 5, -2][i], y, 38, 11, i % 2 ? "G" : "F", 5.5)).join(""), `<g transform="rotate(45 50 50)">${r(24, 42, 52, 16)}${c(22, 40, 11)}${c(22, 60, 11)}${c(78, 40, 11)}${c(78, 60, 11)}</g>`, c(50, 50, 42) + p("M22 24c24 14 24 38 0 52M78 24c-24 14-24 38 0 52", "Y"), heart, p("M22 88V40a28 28 0 0 1 56 0v48", "S") + r(12, 74, 20, 16, "G", 4) + r(68, 74, 20, 16, "G", 4)],
  dental: [tooth, smile, tooth.replace("F", "G"), heart, plus, p("M50 8c19 27 29 38 29 54a29 29 0 0 1-58 0c0-16 10-27 29-54Z")],
  fitness: [c(50, 50, 43) + c(50, 50, 32, "B") + c(50, 50, 24) + c(50, 50, 7, "B"), r(28, 44, 44, 12, "G") + r(15, 22, 15, 56, "F", 3) + r(70, 22, 15, 56, "F", 3) + r(6, 35, 8, 30, "F", 2) + r(86, 35, 8, 30, "F", 2),
    p("M32 46C20 8 80 8 68 46", "S") + c(50, 63, 27), p("M16 50 50 20l34 30M16 82l34-30 34 30", "S"), r(43, 6, 14, 14, "G") + c(50, 57, 36) + c(50, 57, 26, "B") + p("M50 57V40", "S"), bolt],
  finance: [r(16, 70, 62, 15, "F", 7) + r(24, 52, 62, 15, "G", 7) + r(14, 34, 62, 15, "F", 7) + r(22, 16, 62, 15, "G", 7),
    [18, 42, 66].flatMap((y) => [18, 42, 66].map((x) => r(x, y, 17, 17, x === 66 && y === 66 ? "G" : "F", 3))).join(""), c(29, 29, 15) + c(71, 71, 15) + p("M78 20 22 80", "S"),
    c(50, 50, 40) + p("M50 50V10a40 40 0 0 1 40 40Z", "G"), r(20, 10, 60, 80, "F", 3) + r(30, 24, 40, 6, "B") + r(30, 40, 40, 6, "B") + r(30, 56, 24, 6, "B"), r(12, 60, 22, 28) + r(39, 38, 22, 50, "G") + r(66, 14, 22, 74)],
  legal: [p("M50 14V86M30 86h40M18 28h64", "S") + p("M2 56a18 18 0 0 0 36 0ZM62 56a18 18 0 0 0 36 0Z", "G") + p("M20 28 6 56M20 28l14 28M80 28 66 56M80 28l14 28", "T"), p("M50 10 90 36H10Z") + r(19, 41, 12, 34) + r(44, 41, 12, 34) + r(69, 41, 12, 34) + r(10, 80, 80, 9, "G"),
    p(star(16, 44, 36)) + c(50, 50, 24, "B") + c(50, 50, 14, "G"), r(20, 10, 60, 80, "F", 3) + r(30, 24, 40, 6, "B") + r(30, 40, 40, 6, "B") + c(62, 72, 9, "G"), p("M50 94 24 46 37 10h26l13 36Z") + p("M50 94V52", "Y") + c(50, 46, 7, "B")],
  beauty: [around(6, (a) => e(50, 26, 13, 21, a)) + c(50, 50, 11, "G"), r(12, 22, 76, 20, "F", 6) + [14, 26, 38, 50, 62, 74].map((x) => r(x, 38, 7, 42, "F", 3)).join(""), p("M-4 28q27-26 54 0t54 0M-4 54q27-26 54 0t54 0M-4 80q27-26 54 0t54 0", "S"),
    p("M36 66 68 10M64 66 32 10", "S") + c(29, 76, 12, "S") + c(71, 76, 12, "S"), r(39, 8, 22, 18, "G", 3) + r(24, 28, 52, 62, "F", 10) + r(24, 50, 52, 20, "B"), p("M50 8c19 27 29 38 29 54a29 29 0 0 1-58 0c0-16 10-27 29-54Z")],
  food: [c(50, 50, 43) + c(50, 50, 31, "B") + c(50, 50, 19, "G"), c(50, 50, 43) + c(50, 50, 37, "B") + around(8, (a) => p(`M${at(a + 22.5, 6)}L${at(a + 5, 33)}A33 33 0 0 1 ${at(a + 40, 33)}Z`, "G")), p("M14 42h56v18a28 28 0 0 1-56 0Z") + p("M72 48c18-4 18 22-3 20", "S") + p("M32 32c-7-9 7-11 0-22M52 32c-7-9 7-11 0-22", "Z"),
    p("M50 92V40", "S") + [28, 46, 64].map((y) => `<ellipse cx="35" cy="${y}" rx="8" ry="14" transform="rotate(-38 35 ${y})" class="F"/><ellipse cx="65" cy="${y}" rx="8" ry="14" transform="rotate(38 65 ${y})" class="F"/>`).join("") + e(50, 16, 8, 14, 0), p("M22 12v26M34 12v26M46 12v26", "T") + p("M19 34a15 15 0 0 0 30 0Z") + r(30, 44, 8, 46, "F", 4) + p("M66 10c18 8 18 40 6 46v34h-9V10Z", "G"), leaf],
  education: [p("M50 28C38 17 22 17 8 21v56c14-4 30-4 42 7 12-11 28-11 42-7V21c-14-4-30-4-42 7Z") + p("M50 28v56", "Y"), `<g transform="rotate(45 50 50)">${r(38, 2, 24, 12, "G", 4)}${r(38, 17, 24, 50)}${p("M38 70h24L50 96Z", "G")}</g>`, c(27, 28, 19) + r(54, 10, 36, 36, "G") + p("M50 54 86 92H14Z"), p(star(5, 45, 19)), c(50, 40, 30) + r(37, 68, 26, 8, "G", 4) + r(41, 80, 18, 8, "G", 4), p("M6 74a44 44 0 0 1 88 0Z") + p("M26 74a24 24 0 0 1 48 0Z", "B") + c(50, 74, 6, "G")],
  trades: [p(`M${[0, 60, 120, 180, 240, 300].map((a) => at(a, 44)).join("L")}Z`) + c(50, 50, 20, "B"), `<g transform="rotate(45 50 50)">${r(40, 32, 20, 66, "F", 10)}${c(50, 22, 24)}${r(41, -6, 18, 28, "B")}</g>`, p("M50 -4v24a30 30 0 0 0 30 30h24", "P") + r(32, 6, 36, 10, "G") + r(84, 32, 10, 36, "G"), c(50, 50, 42) + r(43, 20, 14, 60, "B") + r(20, 43, 60, 14, "B"),
    r(4, 8, 54, 24) + r(64, 8, 40, 24, "G") + r(-4, 38, 34, 24, "G") + r(36, 38, 60, 24) + r(4, 68, 54, 24) + r(64, 68, 40, 24), r(14, 16, 58, 24, "F", 4) + p("M72 16c14 0 18 8 18 18l-18 6Z") + r(36, 40, 14, 52, "G", 4)],
  other: [r(10, 12, 80, 26) + [10, 30, 50, 70].map((x, i) => p(`M${x} 38h20v14a10 10 0 0 1-20 0Z`, i % 2 ? "F" : "G")).join("") + r(20, 66, 60, 24), p("M20 92V46a30 30 0 0 1 60 0v46Z") + c(66, 64, 5, "B"), sun, p(star(8, 45, 20)), p("M-4 34q27-26 54 0t54 0M-4 66q27-26 54 0t54 0", "S"), heart],
};
const PLAIN = [p("M0 0h100A100 100 0 0 1 0 100Z"), p("M0 50a50 50 0 0 1 100 0Z") + p("M0 100a50 50 0 0 1 100 0Z", "G"), p("M0 0A50 50 0 0 0 100 0ZM0 100a50 50 0 0 1 100 0Z"), p("M0 100V0L100 100Z") + p("M100 0v50L50 0Z", "G"), c(0, 0, 50) + c(100, 100, 50, "G")];

/** Accent is the owner's to change. Spark and tint go with it. */
export const PALETTES = {
  health: { accent: "#0f766e", spark: "#ffb48a", tint: "#d3ebe8" },
  education: { accent: "#3b5bdb", spark: "#ffc933", tint: "#dbe3ff" },
  fitness: { accent: "#f0532d", spark: "#ffd84d", tint: "#ffdccf" },
  trades: { accent: "#f2b705", spark: "#8fb8ff", tint: "#e4eaf2" },
  finance: { accent: "#1f4e3d", spark: "#efb84a", tint: "#d3e4da" },
  legal: { accent: "#6b2737", spark: "#e9b46f", tint: "#ecdadc" },
  beauty: { accent: "#a02c5e", spark: "#ff9f87", tint: "#f8d9e4" },
  food: { accent: "#c4321f", spark: "#ffc02e", tint: "#dde8c4" },
  other: { accent: "#12677f", spark: "#ff9a6b", tint: "#d2ebf0" },
};

const WORDS = [
  ["fitness", /gym|fitness|train(er|ing)|coach|yoga|sport|pilates|zumba|crossfit|martial|swim/i], ["finance", /account|financ|\btax|audit|\bca\b|gst|bookkeep|insur|invest|bank/i], ["legal", /law|legal|advocate|attorney|notary|solicitor/i],
  ["beauty", /salon|beaut|hair|barber|make.?up|nail|spa\b|tattoo|stylist|mehndi/i], ["food", /bak(er|ing)|cake|food|chef|cook|caf[eé]|coffee|restaurant|cater|kitchen|tiffin|sweets?\b|juice/i],
  ["education", /teach|tutor|school|class|professor|music|dance|academy|lesson/i], ["trades", /plumb|electric|carpent|mechanic|paint|build(er|ing)|contract|repair|garage|weld|clean|interior/i],
  ["health", /dent|doctor|clinic|physio|health|medic|therap|nurse|diet|nutrition|\bdr\b|surgeon|physician|p(?:a)?ediatric|gyna?ec|cardio|dermat|orthop|rehab|chiropract|vet\b|pharma|optic/i],
];
/** Health work with drawings of its own. The first drawing always leads. */
const CARE = { dental: /dent|orthodon/i, physio: /physio|rehab|chiropract|osteopath/i, doctor: /doctor|physician|surgeon|\bdr\b|\bgp\b|mbbs|p(a)?ediatric|gyna?ec|cardio|dermat|orthop/i };
/** The trade that a few typed words point to, or null. */
export const guess = (text) => WORDS.find(([, words]) => words.test(text ?? ""))?.[0] ?? null;

function random(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * A list of `count` tiles as SVG text. The same name and trade always give the same tiles.
 * Without a category the tiles come from every trade. The first tile is always a full motif.
 */
export function tiles({ name = "", category = null, profession = "", count = 16, columns = 4, letter = true }) {
  const next = random(`${name.trim().toLowerCase()}|${category}`);
  const shuffled = (list) => list.map((v) => [next(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const own = category === "health" && Object.keys(CARE).find((k) => CARE[k].test(profession));
  const set = own ? SETS[own] : category ? SETS[category] : Object.values(SETS).flatMap((s) => s.slice(0, 2));
  let bag = [], plain = [];
  const initial = letter ? name.match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() : null;
  const letterAt = initial ? 1 + Math.floor(next() * Math.min(count - 1, 6)) : -1;
  const colours = [];
  return Array.from({ length: count }, (_, i) => {
    let k;
    do k = Math.floor(next() * 4); while (k === colours[i - 1] || (count > columns && k === colours[i - columns]));
    colours.push(k);
    let art, turn = 0;
    // Only one letter or digit from the name is ever used, so this stays safe as markup.
    if (i === letterAt) art = `<text x="50" y="54" class="F L">${initial}</text>`;
    else if (i > 0 && next() < 0.24) { if (!plain.length) plain = shuffled(PLAIN); art = plain.pop(); turn = Math.floor(next() * 4) * 90; }
    else { if (!bag.length) bag = shuffled(set); art = own && i === 0 ? set[0] : bag.pop(); }
    return `<svg class="tile k${k}" viewBox="0 0 100 100" aria-hidden="true">${turn ? `<g transform="rotate(${turn} 50 50)">${art}</g>` : art}</svg>`;
  });
}
