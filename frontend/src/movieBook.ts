import { api, fresh, id, todayInIndia, type Sheet } from "./data";

export type Draft = {
  localId: string;
  movie: string;
  movie_id?: string;
  body: Sheet;
  id?: string;
  legacyPublic?: boolean;
  version?: number;
  saved?: string;
  share?: string;
};
export type Book = { drafts: Draft[] };
export type Library = Pick<Sheet, "cast" | "locations" | "contacts">;
export const BOOK_STORAGE_KEY = "pjr-sheets-v2";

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
    const saved = localStorage.getItem(BOOK_STORAGE_KEY);
    const book: { drafts: (Draft & { edit_key?: string })[] } = JSON.parse(
      saved ?? localStorage.getItem("pjr-sheets-v1") ?? "null",
    );
    if (Array.isArray(book?.drafts)) {
      return {
        drafts: book.drafts.map(({ edit_key, ...draft }) => ({
          ...draft,
          movie: draft.movie || draft.localId,
          body: draft.body.title.trim()
            ? draft.body
            : { ...draft.body, title: "Untitled shoot" },
          // Older browsers without a key cached only the shareable fields.
          legacyPublic: draft.legacyPublic || (!saved && !!draft.id && !edit_key) || undefined,
        })),
      };
    }
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
  return { drafts: [] };
}

function hasContent(s: Sheet) {
  return Boolean(
    (s.general_call && s.general_call !== "06:00") ||
    s.rain_note?.trim() ||
    s.schedule.some(
      (entry) => entry.description.trim() || entry.number.trim() || entry.script.trim(),
    ) ||
    s.cast.some((person) => person.name.trim() || person.character.trim()) ||
    s.contacts.some(
      (contact) => contact.name.trim() || contact.role.trim() || contact.phone.trim(),
    ) ||
    s.locations.some(
      (place) =>
        place.lat != null ||
        [
          place.name, place.address, place.landmark, place.reporting, place.map_url,
          place.parking, place.parking_url, place.contact_id, place.emergency_id,
        ].some((value) => value?.trim()),
    ),
  );
}

export function defaultDay(days: Draft[]): { day?: Draft; reason?: string } {
  const today = todayInIndia();
  const sorted = days.slice().sort((a, b) => b.body.shoot_date.localeCompare(a.body.shoot_date));
  const current = sorted.find((day) => day.body.shoot_date === today && hasContent(day.body));
  if (current) return { day: current };
  const latest = sorted.find((day) => day.body.shoot_date && hasContent(day.body));
  if (latest) {
    return {
      day: latest,
      reason: "It’s the latest shoot day with details. Today has no filled-in sheet.",
    };
  }
  const day = sorted.find((day) => day.body.shoot_date === today) ?? sorted[0];
  return { day, reason: day ? "No shoot days have details yet." : undefined };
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

export type SavedDay = {
  id: string;
  movie_id: string;
  body: Sheet;
  version: number;
};

export function directory(local: Draft[], saved: SavedDay[]): Draft[] {
  // Match by server ID, preserving local edits and older movie URLs.
  const byId = new Map(saved.map((row) => [row.id, row]));
  const aliases = new Map<string, string>();
  const cached = local.map((d) => {
    const movie_id = d.movie_id ?? (d.id && byId.get(d.id)?.movie_id);
    if (d.id) byId.delete(d.id);
    if (movie_id) aliases.set(movie_id, d.movie);
    return { ...d, movie_id };
  });
  const uncached = Array.from(byId.values(), (row) => ({
    ...row,
    movie: aliases.get(row.movie_id) ?? row.movie_id,
    localId: row.id,
    saved: JSON.stringify(row.body),
  }));
  return [...uncached, ...cached];
}

function completeLegacyBody(local: Sheet, server: Sheet): Sheet {
  const cast = new Map(server.cast.map((person) => [person.id, person]));
  const locations = new Map(server.locations.map((place) => [place.id, place]));
  const schedule = new Map(server.schedule.map((entry) => [entry.id, entry]));
  const contacts = new Set(local.contacts.map((contact) => contact.id));
  return {
    ...local,
    rain_note: server.rain_note,
    cast: local.cast.map((person) => {
      const original = cast.get(person.id);
      return original
        ? { ...person, phone: original.phone, email: original.email }
        : person;
    }),
    locations: local.locations.map((place) => {
      const original = locations.get(place.id);
      if (!original) return place;
      return {
        ...place,
        parking: original.parking,
        parking_url: original.parking_url,
        contact_id: contacts.has(original.contact_id) ? original.contact_id : "",
        emergency_id: contacts.has(original.emergency_id) ? original.emergency_id : "",
      };
    }),
    schedule: local.schedule.map((entry) => {
      const original = schedule.get(entry.id);
      return original?.script && !original.share_script && entry.kind === "scene"
        ? { ...entry, script: original.script, share_script: false }
        : entry;
    }),
  };
}

export function refreshBook(
  book: Book,
  rows: SavedDay[],
  cachedBeforeRequest: Set<string | undefined>,
): Book {
  const byId = new Map(rows.map((row) => [row.id, row]));
  let changed = false;
  const drafts = book.drafts.flatMap((draft) => {
    if (!draft.id) return [draft];
    const row = byId.get(draft.id);
    const dirty = draft.saved !== JSON.stringify(draft.body);
    if (!row) {
      if (dirty || !cachedBeforeRequest.has(draft.id)) return [draft];
      changed = true;
      return [];
    }
    const newer = row.version > (draft.version ?? 0);
    const restore = draft.legacyPublic && row.version === draft.version;
    if (dirty ? !restore : !newer && !restore) return [draft];
    changed = true;
    return [{
      ...draft,
      ...row,
      body: dirty ? completeLegacyBody(draft.body, row.body) : row.body,
      saved: JSON.stringify(row.body),
      legacyPublic: undefined,
      share: newer || dirty ? undefined : draft.share,
    }];
  });
  return changed ? { drafts } : book;
}

export async function saveDraft(d: Draft, anchor?: Draft): Promise<Draft> {
  if (d.legacyPublic) {
    throw Error("This draft needs the complete server copy. Refresh, or use Reopen saved if the server has a newer version.");
  }
  const saved = JSON.stringify(d.body);
  if (d.id && d.saved === saved) return d;
  const path = anchor ? "/sheets?from_sheet=" + anchor.id : "/sheets";
  const result = d.id
    ? await api(
        "/sheets/" + d.id,
        "PUT",
        { version: d.version, body: d.body },
      )
    : await api(path, "POST", d.body);
  return { ...d, ...result, saved, share: undefined };
}
