import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Candidate, Input, Profile } from "./schema.ts";

export interface Project {
  id: string;
  /** Email of the person who made it; empty when sign-in is off. */
  owner?: string;
  status: "searching" | "choosing" | "building" | "ready" | "failed";
  input: Input;
  steps: string[];
  candidates: Candidate[];
  profile: Profile | null;
  error: string | null;
  slug: string | null;
}

export class Store {
  private db: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sites (slug TEXT PRIMARY KEY, project_id TEXT NOT NULL UNIQUE, html TEXT NOT NULL);`);
    // Work in progress cannot survive a restart, so let the visitor retry it.
    for (const row of this.db.prepare("SELECT data FROM projects").all()) {
      const p = JSON.parse(row.data as string) as Project;
      if (p.status === "searching" || p.status === "building") this.save({ ...p, status: "failed", error: "The server restarted while we were working." });
    }
  }
  get(id: string): Project | null {
    const row = this.db.prepare("SELECT data FROM projects WHERE id = ?").get(id);
    return row ? JSON.parse(row.data as string) : null;
  }
  save(p: Project) {
    this.db.prepare("INSERT INTO projects VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data").run(p.id, JSON.stringify(p));
  }
  delete(id: string) {
    this.db.prepare("DELETE FROM sites WHERE project_id = ?").run(id);
    this.db.prepare("DELETE FROM projects WHERE id = ?").run(id);
  }
  site(slug: string): string | null {
    return (this.db.prepare("SELECT html FROM sites WHERE slug = ?").get(slug)?.html as string) ?? null;
  }
  /** The project behind a published address. */
  published(slug: string): Project | null {
    const row = this.db.prepare("SELECT project_id FROM sites WHERE slug = ?").get(slug);
    return row ? this.get(row.project_id as string) : null;
  }
  /** Publishes the page, keeping an existing address on re-publish. Returns the slug. */
  publish(p: Project, page: (slug: string) => string): string {
    const base = p.profile!.displayName.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "site";
    let slug = p.slug ?? base;
    for (let n = 2; !p.slug && this.site(slug) !== null; n++) slug = `${base}-${n}`;
    this.db.prepare("INSERT INTO sites VALUES (?, ?, ?) ON CONFLICT(slug) DO UPDATE SET html = excluded.html").run(slug, p.id, page(slug));
    return slug;
  }
  unpublish(id: string) { this.db.prepare("DELETE FROM sites WHERE project_id = ?").run(id); }
}
