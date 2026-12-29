/** Styles for the generated sites: shared structure first, then one block per look. */
export const SITE_CSS = `
*{box-sizing:border-box;margin:0}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{--ink:#1a2226;--soft:#55636a;--line:#d8e0e2;background:var(--paper);color:var(--ink);font:400 1.0625rem/1.6 var(--body);overflow-wrap:break-word}
.wrap{width:min(1120px,100% - 2.5rem);margin-inline:auto}
section{scroll-margin-top:1rem}
h1,h2,h3{font-family:var(--display);line-height:1.12;text-wrap:balance}
h1{font-size:clamp(2.3rem,5.4vw,4rem)}
h2{font-size:clamp(1.7rem,3.2vw,2.4rem);margin-bottom:1.75rem}
h3{font-size:1.2rem}
img{display:block;max-width:100%}
ul{list-style:none;padding:0}
a{color:var(--accent-text);text-underline-offset:.2em}
a:focus-visible{outline:3px solid var(--accent-text);outline-offset:3px}
.top{display:flex;flex-wrap:wrap;gap:.5rem 2rem;align-items:baseline;justify-content:space-between;padding-block:1.4rem}
.name{font-family:var(--display);font-size:1.25rem;color:inherit;text-decoration:none}
nav{display:flex;flex-wrap:wrap;gap:.25rem 1.5rem}
nav a{color:inherit;text-decoration:none;padding-block:.25rem}
nav a:hover{text-decoration:underline}
.hero .wrap{display:grid;gap:3rem;align-items:center}
.role{margin-bottom:1rem;font-weight:600}
.actions{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:2rem}
.button{display:inline-block;padding:.8rem 1.5rem;background:var(--accent);color:var(--on-accent);font-weight:600;text-decoration:none;border-radius:var(--round);border:2px solid var(--accent)}
.button:hover{filter:brightness(.92)}
.button.quiet{background:none;color:inherit;border-color:currentColor}
.rated{margin-top:1.5rem;color:var(--soft)}
.portrait{width:100%;aspect-ratio:4/5;object-fit:cover}
.glance>div{padding:1rem 0;border-top:1px solid var(--line)}
.glance>div:first-child{border-top:0}
.glance dt{color:var(--soft);font-size:.95rem}
.glance dd{margin:0}
.services,.about,.reviews,.gallery,.contact{padding-block:clamp(3.5rem,8vw,6rem)}
.services li p,.prose{max-width:65ch}
.services li p{color:var(--soft);margin-top:.4rem}
.prose p+p{margin-top:1rem}
.credentials{margin-top:2rem}
.credentials li{padding:.75rem 0;border-top:1px solid var(--line)}
.gallery .wrap{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:1rem}
.gallery img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:var(--round-img)}
.quotes{columns:2 20rem;column-gap:3rem}
figure{break-inside:avoid;margin:0 0 2.25rem}
blockquote{margin:0;white-space:pre-line}
figcaption{margin-top:.6rem;color:var(--soft)}
.contact .wrap{display:grid;gap:3rem}
table{width:100%;border-collapse:collapse;margin-top:1rem}
th,td{text-align:left;font-weight:400;padding:.5rem 0;border-top:1px solid var(--line);vertical-align:top}
footer{display:flex;flex-wrap:wrap;gap:.5rem 2rem;justify-content:space-between;padding-block:2rem}
.links{display:flex;flex-wrap:wrap;gap:.5rem 1.25rem}
.bar{display:none}
@media(min-width:800px){
  .hero .wrap{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)}
  .hero .pitch:only-child{grid-column:1/-1}
  .about .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:0 3rem}
  .about h2{grid-row:1/3}
  .about .prose,.about .credentials{grid-column:2}
  .contact .wrap{grid-template-columns:1fr 1fr}
}
@media(max-width:799px){
  .portrait{max-height:26rem}
  .bar{position:sticky;bottom:0;display:flex;background:var(--accent);z-index:2;padding-bottom:env(safe-area-inset-bottom)}
  .bar a{flex:1;text-align:center;padding:.95rem .5rem;color:var(--on-accent);font-weight:600;text-decoration:none}
  .bar a+a{border-left:1px solid color-mix(in srgb,var(--on-accent) 30%,transparent)}
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}

/* calm: clinics and teachers. Quiet tinted page, white panels, soft corners. */
.calm{--display:Figtree,system-ui,sans-serif;--body:Figtree,system-ui,sans-serif;--round:.6rem;--round-img:1rem}
.calm h1,.calm h2{font-weight:600;letter-spacing:-.02em}
.calm .name{font-weight:700}
.calm .role{color:var(--accent-text)}
.calm .hero{padding-block:clamp(2.5rem,6vw,5rem)}
.calm .portrait{border-radius:1rem}
.calm .glance{background:#fff;border-radius:1rem;padding:.75rem 1.75rem}
.calm .services{background:#fff}
.calm .services ul{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:2.25rem 3rem}
.calm .services h3{font-weight:600}
.calm .contact{background:#fff}
.calm .about+.reviews,.bold .services+.about{padding-top:0}

/* bold: gyms and trades. The hero is one block of colour; type does the work. */
.bold{--display:"Barlow Condensed",Impact,sans-serif;--body:Barlow,system-ui,sans-serif;--round:0;--round-img:0;--ink:#14171a}
.bold h1,.bold h2,.bold h3,.bold .name{text-transform:uppercase;font-weight:800}
.bold h1{font-size:clamp(3.2rem,10vw,7rem);line-height:.92}
.bold h2{font-size:clamp(2.4rem,6vw,4rem);line-height:.95}
.bold h3{font-size:1.7rem;font-weight:700}
.bold .name{font-size:1.6rem}
.bold .hero{background:var(--accent);color:var(--on-accent);padding-block:clamp(3rem,8vw,6.5rem)}
.bold .hero .button{background:var(--on-accent);color:var(--accent);border-color:var(--on-accent)}
.bold .hero .button:first-child{background:#14171a;color:#fff;border-color:#14171a}
.bold .hero .button.quiet{background:none;color:inherit;border-color:currentColor}
.bold .hero .glance>div{border-color:currentColor}
.bold .hero dt,.bold .hero .rated{color:inherit}
.bold .glance dd{font-weight:600}
.bold .services li{display:grid;gap:.25rem 3rem;padding:1.4rem 0;border-top:3px solid var(--ink)}
.bold .services li p{margin:0}
.bold .reviews{background:#14171a;color:#fff}
.bold .reviews figcaption,.bold .reviews a{color:#c3cace}
.bold blockquote{font-size:1.2rem;font-weight:500}
.bold .credentials li{font-weight:600;border-color:var(--ink)}
@media(min-width:800px){.bold .services li{grid-template-columns:1fr 1.4fr}}

/* ledger: accountants and lawyers. Ruled lines and a reading serif, like a well-kept book. */
.ledger{--display:"Source Serif 4",Georgia,serif;--body:"Source Sans 3",system-ui,sans-serif;--round:.15rem;--round-img:0;--line:#c9cfd2}
.ledger h1,.ledger h2{font-weight:400;letter-spacing:-.015em}
.ledger h3,.ledger .name{font-weight:600}
.ledger .top{border-bottom:1px solid var(--ink)}
.ledger .hero{padding-block:clamp(3rem,8vw,6rem)}
.ledger .hero .wrap{align-items:end}
.ledger .role{font-weight:400;color:var(--soft)}
.ledger .glance{border-top:3px solid var(--accent)}
.ledger .services .wrap,.ledger .reviews .wrap{border-top:1px solid var(--ink);padding-top:2.5rem}
.ledger .services,.ledger .reviews{padding-block:0 clamp(3.5rem,8vw,6rem)}
.ledger .services li{display:grid;gap:.25rem 3rem;padding:1.1rem 0;border-top:1px solid var(--line)}
.ledger .services li p{margin:0}
.ledger .about{background:var(--accent);color:var(--on-accent);margin-bottom:clamp(3.5rem,8vw,6rem)}
.ledger .about li{border-color:color-mix(in srgb,var(--on-accent) 35%,transparent)}
.ledger blockquote{font-family:var(--display);font-size:1.15rem}
@media(min-width:800px){.ledger .services .wrap,.ledger .reviews .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:3rem}.ledger .services li{grid-template-columns:1fr 1.5fr}.ledger .quotes{columns:1}}

/* warm: salons, kitchens and shops. Tinted bands, a rounded serif, arched photos. */
.warm{--display:"Young Serif",Georgia,serif;--body:Karla,system-ui,sans-serif;--round:2rem;--round-img:.75rem;--ink:#2a2023;--soft:#665a5d;--line:color-mix(in srgb,var(--accent) 25%,#fff)}
.warm h1,.warm h2,.warm h3{font-weight:400}
.warm .hero{background:color-mix(in srgb,var(--accent) 12%,#fff);padding-block:clamp(3rem,7vw,5.5rem)}
.warm .role{color:var(--accent-text)}
.warm .portrait{border-radius:50vw 50vw .75rem .75rem}
.warm .services ul{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,420px),1fr));gap:0 3.5rem}
.warm .services li{padding:1.2rem 0;border-top:1px solid var(--line)}
.warm .about{background:color-mix(in srgb,var(--accent) 7%,#fff)}
.warm .contact{background:color-mix(in srgb,var(--accent) 12%,#fff)}
`.replace(/\/\*.*?\*\//g, "").replace(/\n\s*/g, "");
