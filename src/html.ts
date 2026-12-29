/** Tagged template that escapes every value unless it is already Html. */
export class Html { readonly value: string; constructor(value: string) { this.value = value; } toString() { return this.value; } }
const escape = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const toHtml = (v: unknown): string =>
  v instanceof Html ? v.value : Array.isArray(v) ? v.map(toHtml).join("") : v === null || v === undefined || v === false ? "" : escape(String(v));
export const html = (parts: TemplateStringsArray, ...values: unknown[]) =>
  new Html(parts.reduce((out, part, i) => out + toHtml(values[i - 1]) + part));
export const raw = (v: string) => new Html(v);
