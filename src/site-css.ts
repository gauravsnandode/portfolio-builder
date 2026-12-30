import { readFileSync } from "node:fs";

/** Styles for the generated sites: shared structure first, then one block per look. */
export const SITE_CSS = (readFileSync(new URL("../public/tiles.css", import.meta.url), "utf8") + `
*{box-sizing:border-box;margin:0}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{--deep:color-mix(in oklab,var(--accent) 32%,#0d1117);--ink:#161b1f;--soft:#4f5b61;--line:color-mix(in srgb,var(--deep) 22%,#fff);background:var(--paper);color:var(--ink);font:400 1.0625rem/1.6 var(--body);overflow-wrap:break-word}
.wrap{width:min(1240px,100% - 2.5rem);margin-inline:auto}
section{scroll-margin-top:0}
h1,h2,h3{font-family:var(--display);line-height:1.05;text-wrap:balance}
h1{font-size:clamp(2.6rem,6.2vw,5.2rem)}
h2{font-size:clamp(2rem,4.6vw,3.6rem);margin-bottom:clamp(1.75rem,4vw,3rem)}
h3{font-size:1.35rem}
img{display:block;max-width:100%}
ul{list-style:none;padding:0}
a{color:var(--accent-text);text-underline-offset:.2em}
:focus-visible{outline:3px solid currentColor;outline-offset:3px}
.top{display:flex;flex-wrap:wrap;gap:.4rem 2rem;align-items:center;justify-content:space-between;padding-block:1.2rem}
.name{font-family:var(--display);font-size:1.4rem;color:inherit;text-decoration:none}
nav{display:flex;flex-wrap:wrap;gap:.25rem 1.5rem}
nav a{color:inherit;text-decoration:none;padding-block:.25rem;border-bottom:3px solid transparent}
nav a:hover{border-color:var(--accent)}
.hero .wrap{display:grid;gap:clamp(2rem,4vw,4rem);align-items:center}
.role{margin-bottom:1rem;font-weight:600;font-size:1.15rem}
.actions{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:2.25rem}
.button{display:inline-block;padding:.95rem 1.7rem;background:var(--accent);color:var(--on-accent);font-weight:600;text-decoration:none;border-radius:var(--round);border:2px solid var(--accent);transition:translate .2s}
.button:hover{translate:0 -3px}
.button.quiet{background:none;color:inherit;border-color:currentColor}

/* the patchwork: sixteen squares, one motif or the photo taking a larger block */
.patchwork{display:grid;grid-template-columns:repeat(4,1fr);gap:var(--gap,0);grid-auto-flow:dense}
.patchwork>.tile:first-child{grid-area:1/1/3/3}
.corner1>.tile:first-child{grid-area:1/3/3/5}
.corner2>.tile:first-child{grid-area:3/1/5/3}
.corner3>.tile:first-child{grid-area:2/2/4/4}
.patchwork>img,.where img{background:var(--accent)}
.patchwork>img{grid-area:1/1/4/4;width:100%;height:100%;aspect-ratio:1;object-fit:cover}
.corner1>img,.corner3>img{grid-area:1/2/4/5}
.patchwork .tile{border-radius:var(--tile,0);transition:rotate .5s cubic-bezier(.3,1.4,.5,1)}
.patchwork>img{border-radius:var(--tile,0)}
.patchwork .tile:hover{rotate:90deg}

.facts{background:var(--deep);color:#fff}
.facts dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:1.5rem 2.5rem;padding-block:2rem}
.facts dt{color:var(--spark);font-size:.95rem}
.facts dd{margin:.15rem 0 0}
.facts .score strong{font:700 3.2rem/1 var(--display);margin-right:.35rem;vertical-align:-.08em}

.credit{margin-top:.6rem;font-size:.9rem}
.credit a{color:inherit}
.find h2{margin-bottom:1.5rem}
.where{display:grid;gap:1.25rem}
.where iframe{border:0;width:100%;height:clamp(20rem,55vh,30rem);background:var(--tint);border-radius:var(--panel,0)}
.where img{width:100%;height:clamp(20rem,55vh,30rem);object-fit:cover;border-radius:var(--panel,0)}
.services,.about,.reviews,.gallery,.find,.contact{padding-block:clamp(4rem,9vw,7.5rem)}
.services li p{max-width:60ch;margin-top:.5rem}
.prose{max-width:62ch}
.prose p+p{margin-top:1rem}
.prose p:first-child{font-size:clamp(1.3rem,2.3vw,1.75rem);line-height:1.4}
.credentials{margin-top:2.5rem}
.credentials li{padding:.9rem 0 .9rem 2.1rem;position:relative;font-weight:500}
.credentials li::before{content:"";position:absolute;left:0;top:1.2rem;width:1.05rem;height:1.05rem;background:var(--accent);border-radius:0 100% 0 0}
.credentials li:nth-child(even)::before{background:var(--spark);border-radius:0 0 100% 0}
.gallery .wrap{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:var(--gap,0)}
.gallery img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:var(--tile,0)}
.reviews h2{font-size:clamp(1.4rem,2.2vw,1.8rem);margin-bottom:1.25rem}
.quotes{columns:2 20rem;column-gap:3.5rem}
figure{break-inside:avoid;margin:0 0 2.5rem}
blockquote{margin:0;white-space:pre-line}
figcaption{margin-top:.75rem;color:var(--soft)}
.lead{margin-bottom:clamp(2.5rem,6vw,4.5rem)}
.lead blockquote{font:var(--lead-weight,500) clamp(1.8rem,4.6vw,3.7rem)/1.14 var(--display);text-wrap:balance}
.lead blockquote::before{content:"“"}.lead blockquote::after{content:"”"}

.frieze{display:grid;grid-template-columns:repeat(14,max(5.5rem,100vw/13));overflow:hidden}
.contact{background:var(--deep);color:#fff}
.contact .wrap{display:grid;gap:3rem}
.contact h2{font-size:clamp(2.6rem,7vw,5.5rem);margin-bottom:1.5rem}
.contact p{font-size:1.2rem}
.contact .button{background:none;border-color:#fff;color:#fff}
.contact .button:first-child{background:var(--spark);border-color:var(--spark);color:#0d1117}
.contact h3{color:var(--spark)}
table{width:100%;border-collapse:collapse;margin-top:1rem}
th,td{text-align:left;font-weight:400;padding:.7rem 0;border-top:1px solid color-mix(in srgb,#fff 28%,transparent);vertical-align:top}
footer{display:flex;flex-wrap:wrap;gap:.5rem 2rem;justify-content:space-between;padding-block:2rem}
.links{display:flex;flex-wrap:wrap;gap:.5rem 1.25rem}
.bar{display:none}
@media(min-width:800px){
  .where:has(iframe+div){grid-template-columns:1.6fr 1fr}
  .hero .wrap{grid-template-columns:minmax(0,1.12fr) minmax(0,1fr)}
  .about .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.7fr);gap:0 4rem}
  .about h2{grid-row:1/3}
  .about .prose,.about .credentials{grid-column:2}
  .contact .wrap{grid-template-columns:1.3fr 1fr;align-items:end}
}
@media(max-width:799px){
  .bar{position:sticky;bottom:0;display:flex;background:var(--accent);z-index:2;padding-bottom:env(safe-area-inset-bottom)}
  .bar a{flex:1;text-align:center;padding:.95rem .5rem;color:var(--on-accent);font-weight:600;text-decoration:none}
  .bar a+a{border-left:1px solid color-mix(in srgb,var(--on-accent) 30%,transparent)}
}
@media(prefers-reduced-motion:no-preference){
  /* tiles land one after another, then the frieze slides as you scroll */
  .patchwork>*{animation:land .6s cubic-bezier(.2,1.3,.4,1) backwards}
  .patchwork>:nth-child(4n+2){animation-delay:.08s}.patchwork>:nth-child(4n+3){animation-delay:.16s}.patchwork>:nth-child(4n){animation-delay:.24s}.patchwork>:nth-child(n+8){animation-duration:.95s}
  @keyframes land{from{scale:.2;rotate:-90deg}}
  @supports(animation-timeline:view()){
    .frieze>*{animation:slide linear both;animation-timeline:view()}
    @keyframes slide{from{translate:0}to{translate:-100%}}
  }
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}.button,.patchwork .tile{transition:none}.patchwork .tile:hover{rotate:none}}

/* calm: clinics and teachers. Rounded tiles with air between them, services as blocks of colour. */
.calm{--display:Gabarito,system-ui,sans-serif;--body:Figtree,system-ui,sans-serif;--round:3rem;--tile:22%;--gap:.6rem;--panel:1.75rem;--lead-weight:500}
.calm h1,.calm h2{font-weight:700;letter-spacing:-.02em}
.calm h3,.calm .name{font-weight:700}
.calm .role{color:var(--accent-text)}
.calm .hero{padding-block:clamp(1.5rem,4vw,3.5rem) clamp(3rem,6vw,5rem)}
.calm .patchwork>img,.calm .patchwork>.tile:first-child{border-radius:12%}
.calm .services ul{display:flex;flex-wrap:wrap;gap:.75rem}
.calm .services li{flex:1 1 300px;min-height:13rem;padding:1.75rem;border-radius:1.75rem;background:var(--tint);display:flex;flex-direction:column;justify-content:flex-end}
.calm .services li:first-child{flex:2 1 460px;background:var(--accent);color:var(--on-accent)}
.calm .services li:first-child h3{font-size:clamp(1.7rem,3vw,2.5rem)}
.calm .services li:nth-child(4n+3){background:var(--spark);color:#0d1117}
.calm .about{padding-top:0}
.calm .reviews{background:var(--tint)}
.calm .reviews figcaption{color:inherit}
.calm .reviews a{color:inherit}
.calm .frieze .tile{border-radius:0}

/* bold: gyms and trades. The hero is one block of colour and the tiles run off its edge. */
.bold{--display:"Barlow Condensed",Impact,sans-serif;--body:Barlow,system-ui,sans-serif;--round:0;--lead-weight:800;--deep:#14171a}
.bold h1,.bold h2,.bold h3,.bold .name{text-transform:uppercase;font-weight:800}
.bold h1{font-size:clamp(3.6rem,9.2vw,8.4rem);line-height:.86}
.bold h2:not(.reviews h2){font-size:clamp(3rem,8vw,6.5rem);line-height:.9}
.bold .name{font-size:1.8rem}
.bold .hero{background:var(--accent);color:var(--on-accent);overflow:hidden}
.bold .pitch{padding-block:clamp(2.5rem,6vw,5rem)}
.bold .hero .button{background:#14171a;color:#fff;border-color:#14171a}
.bold .hero .button.quiet{background:none;color:inherit;border-color:currentColor}
.bold .tile{--deep:#14171a}
.bold .facts dd{font-weight:600}
.bold .facts .score strong{font-weight:800;font-size:4rem}
.bold .services .wrap{width:100%}
.bold .services h2,.bold .services li{padding-inline:max(1.25rem,(100% - 1240px)/2)}
.bold .services li{display:grid;gap:.25rem 3rem;align-items:center;padding-block:1.4rem;border-top:4px solid var(--ink);transition:background .2s,color .2s}
.bold .services li:last-child{border-bottom:4px solid var(--ink)}
.bold .services li:hover{background:var(--accent);color:var(--on-accent)}
.bold .services h3{font-size:clamp(2.2rem,5vw,4rem);line-height:.95}
.bold .services li p{margin:0;font-size:1.15rem}
.bold .about{background:var(--spark);color:#14171a}
.bold .credentials li::before{background:#14171a}
.bold .lead blockquote{text-transform:uppercase;font-size:clamp(2.6rem,7vw,6rem);line-height:.95}
.bold .contact{background:#14171a}
.bold .contact h2{font-size:clamp(3.4rem,11vw,9rem)}
@media(min-width:800px){.bold .services li{grid-template-columns:1.3fr 1fr}.bold .hero .wrap{align-items:stretch}.bold .pitch{align-self:center}.bold .art{align-self:center;margin-right:calc((100% + 4rem)*-.12)}}

/* ledger: accountants and lawyers. A frieze across the front, then ruled entries like a well-kept book. */
.ledger{--display:"Source Serif 4",Georgia,serif;--body:"Source Sans 3",system-ui,sans-serif;--round:0;--lead-weight:400}
.ledger h1,.ledger h2{font-weight:400;letter-spacing:-.025em}
.ledger h3,.ledger .name{font-weight:600}
.ledger .hero{padding-block:clamp(2rem,5vw,4rem) 0}
.ledger .has-photo{padding-bottom:clamp(3rem,6vw,5rem)}
.ledger .role{color:var(--accent-text)}
.ledger .facts .score strong{font-weight:400}
.ledger .services li{display:grid;gap:.25rem 3rem;align-items:baseline;padding:1.5rem 0;border-top:1px solid var(--ink)}
.ledger .services li:last-child{border-bottom:1px solid var(--ink)}
.ledger .services h3{font-weight:400;font-size:clamp(1.6rem,3vw,2.4rem)}
.ledger .services li p{margin:0}
.ledger .about{background:var(--tint)}
.ledger .prose p:first-child{font-family:var(--display)}
.ledger blockquote{font-family:var(--display)}
@media(min-width:800px){
  .ledger .services li{grid-template-columns:1.2fr 1fr}
  .ledger .hero:not(.has-photo) .wrap{grid-template-columns:1fr;width:100%}
  .ledger .hero:not(.has-photo) .pitch{width:min(1240px,100% - 2.5rem);margin-inline:auto}
  .ledger .hero:not(.has-photo) h1{max-width:18ch}
  .ledger .hero:not(.has-photo) .patchwork{grid-template-columns:repeat(8,1fr)}
  .ledger .hero:not(.has-photo) .patchwork>.tile:first-child{grid-area:1/3/3/5}
  .ledger .hero:not(.has-photo) .corner1>.tile:first-child,.ledger .hero:not(.has-photo) .corner3>.tile:first-child{grid-area:1/6/3/8}
}

/* warm: salons, kitchens and shops. An arched window of tiles and a printed menu. */
.warm{--display:"Young Serif",Georgia,serif;--body:Karla,system-ui,sans-serif;--round:3rem;--lead-weight:400;--gap:0}
.warm h1,.warm h2,.warm h3{font-weight:400}
.warm .top{position:relative;z-index:1}
.warm .hero{background:var(--tint);margin-top:-5rem;padding-block:clamp(7rem,10vw,9rem) clamp(3rem,6vw,5rem)}
.warm{--panel:1.75rem}
.warm .role{color:var(--deep)}
.warm .patchwork{border-radius:50vw 50vw 0 0;overflow:hidden}
.warm .facts{background:var(--accent);color:var(--on-accent)}
.warm .facts dt{color:inherit}
.warm .facts .score strong{font-weight:400}
.warm .services .wrap{text-align:center}
.warm .services ul{max-width:900px;margin-inline:auto}
.warm .services li{padding:1.9rem 0}
.warm .services li+li{border-top:3px dotted var(--accent)}
.warm .services h3{font-size:clamp(1.8rem,3.8vw,2.9rem)}
.warm .services li p{margin-inline:auto}
.warm .about{background:var(--spark);color:#0d1117}
.warm .credentials li::before,.warm .credentials li:nth-child(even)::before{background:#0d1117}
@media(max-width:799px){.warm .hero{margin-top:-8rem;padding-top:9.5rem}}
`).replace(/\/\*.*?\*\//gs, "").replace(/\n\s*/g, "");
