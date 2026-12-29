import type { Category } from "../src/schema.ts";
export const PALETTES: Record<Category, { accent: string; spark: string; tint: string }>;
export function guess(text: string | null | undefined): Category | null;
export function tiles(options: { name?: string; category?: Category | null; profession?: string; count?: number; columns?: number; letter?: boolean }): string[];
