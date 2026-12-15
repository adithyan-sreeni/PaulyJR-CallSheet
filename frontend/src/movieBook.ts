import { api, fresh, id, type Sheet } from "./data";

export type Draft = {
  localId: string;
  movie: string;
  movie_id?: string;
  body: Sheet;
  id?: string;
  edit_key?: string;
  version?: number;
  saved?: string;
  share?: string;
};
export type Book = { active: string; drafts: Draft[] };
export type Library = Pick<Sheet, "cast" | "locations" | "contacts">;

export function newDraft(
  title: string,
  date: string,
  movie: string = id(),
): Draft {
  return {
    localId: id(),
    movie,
    body: { ...fresh(), title, shoot_date: date },
  };
}

export function load(): Book {
  try {
    const book: Book = JSON.parse(
      localStorage.getItem("pjr-sheets-v1") || "null",
    );
    if (Array.isArray(book?.drafts)) {
      // Older saved sheets each have their own edit key. Never join them by title alone.
      for (const draft of book.drafts) {
        if (draft.movie) continue;
        draft.movie = draft.localId;
        if (!draft.body.title.trim()) draft.body.title = "Untitled shoot";
      }
      return book;
    }
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
  return { active: "", drafts: [] };
}

export function nextDay(drafts: Draft[]) {
  const latest = drafts
    .map((d) => d.body.shoot_date)
    .sort()
    .at(-1);
  if (!latest) return fresh().shoot_date;
  const date = new Date(latest + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

// Keep one reusable copy per stable ID. Daily call times and assignments stay on each sheet.
export function libraryFor(sheets: Library[]): Library {
  function unique<T extends { id: string; name: string }>(items: T[]) {
    const entries = new Map<string, T>();
    for (const item of items)
      if (item.name.trim() && !entries.has(item.id)) entries.set(item.id, item);
    return Array.from(entries.values());
  }
  return {
    cast: unique(sheets.flatMap((s) => s.cast)),
    locations: unique(sheets.flatMap((s) => s.locations)),
    contacts: unique(sheets.flatMap((s) => s.contacts)),
  };
}

export type PublicDay = {
  id: string;
  movie_id: string;
  body: Sheet;
  version: number;
};

export function directory(local: Draft[], saved: PublicDay[]): Draft[] {
  // Match by server ID, preserving private local edits and pre-dashboard URLs.
  const byId = new Map(saved.map((row) => [row.id, row]));
  const aliases = new Map<string, string>();
  const owned = local.map((d) => {
    const movie_id = d.movie_id ?? (d.id && byId.get(d.id)?.movie_id);
    if (d.id) byId.delete(d.id);
    if (movie_id) aliases.set(movie_id, d.movie);
    return { ...d, movie_id };
  });
  const visitors = Array.from(byId.values(), (row) => ({
    ...row,
    movie: aliases.get(row.movie_id) ?? row.movie_id,
    localId: row.id,
    saved: JSON.stringify(row.body),
  }));
  return [...visitors, ...owned];
}

export async function saveDraft(d: Draft, anchor?: Draft): Promise<Draft> {
  const saved = JSON.stringify(d.body);
  if (d.id && d.saved === saved) return d;
  const path = anchor ? "/sheets?from_sheet=" + anchor.id : "/sheets";
  const result = d.id
    ? await api(
        "/sheets/" + d.id,
        "PUT",
        { version: d.version, body: d.body },
        d.edit_key,
      )
    : await api(path, "POST", d.body, anchor?.edit_key);
  return { ...d, ...result, saved, share: undefined };
}
