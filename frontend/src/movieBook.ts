import { fresh, id, type Sheet } from "./data";

export type Draft = {
  localId: string;
  movie: string;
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
  const sample = { localId: id(), movie: id(), body: fresh(true) };
  return { active: sample.localId, drafts: [sample] };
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
