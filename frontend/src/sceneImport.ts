import {
  actor,
  event,
  id,
  place,
  type Contact,
  type Entry,
  type Person,
  type Sheet,
} from "./data";

type Scene = Pick<
  Entry,
  "kind" | "number" | "description" | "time" | "day_offset"
> & {
  location: string;
  cast: string[];
};
export type Parsed = {
  general_call: string;
  scenes: Scene[];
  cast: Pick<Person, "name" | "character" | "time" | "day_offset">[];
  contacts: Omit<Contact, "id">[];
  warnings: string[];
};

const key = (s: string) =>
  s.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
function identity(row: Scene | Entry) {
  const number = key(row.number);
  return JSON.stringify([
    row.kind,
    row.day_offset,
    row.time,
    number ||
      (["meal", "wrap"].includes(row.kind) && row.time
        ? ""
        : key(row.description)),
  ]);
}
function order(row: Scene | Entry) {
  return row.time ? row.day_offset + row.time : "2";
}

export function planImport(sheet: Sheet, parsed: Parsed, removed: Set<string>) {
  const warnings = [...parsed.warnings];
  const seen = new Set(sheet.schedule.map(identity));
  const rows = parsed.scenes
    .flatMap((row, index) => {
      const k = identity(row);
      if (seen.has(k)) {
        warnings.push(
          `${row.number ? "Scene " + row.number : row.description} ${row.time} · already on sheet or repeated in paste`,
        );
        return [];
      }
      seen.add(k);
      return removed.has("row" + index) ? [] : [{ row, index }];
    })
    .sort((a, b) => order(a.row).localeCompare(order(b.row)));

  const next = {
    ...sheet,
    locations: [...sheet.locations],
    cast: [...sheet.cast],
    contacts: [...sheet.contacts],
  };
  const details: { group: string; token: string; label: string }[] = [];
  if (
    parsed.general_call &&
    parsed.general_call !== sheet.general_call &&
    !removed.has("call")
  ) {
    next.general_call = parsed.general_call;
    details.push({
      group: "General call",
      token: "call",
      label: `${sheet.general_call || "Unset"} → ${next.general_call} (overwrite)`,
    });
  }
  const locations = new Map<string, string>();
  const members = new Map<string, string>();
  const original = sheet.locations.find(
    (p) => p.id === sheet.primary_location_id,
  );
  // Reuse the editor's empty first location without discarding an address or map pin.
  const blank =
    original &&
    Object.entries(original).every(
      ([field, v]) => field === "id" || v === "" || v == null,
    );
  for (const { row } of rows) {
    const name = key(row.location);
    const token = "place:" + name;
    if (!name || locations.has(name) || removed.has(token)) continue;
    let location = next.locations.find((p) => key(p.name) === name);
    const reused = !!location;
    if (!location && blank && !locations.size) {
      location = { ...original, name: row.location };
      next.locations[next.locations.indexOf(original)] = location;
    }
    if (!location) {
      location = place(row.location);
      next.locations.push(location);
    }
    if (!locations.size && !removed.has("primary"))
      next.primary_location_id = location.id;
    locations.set(name, location.id);
    details.push({
      group: "Locations",
      token,
      label: `${location.name} · ${reused ? "reuse, keep details" : "new"}${next.primary_location_id === location.id ? " · primary" : ""}`,
    });
  }
  if (next.primary_location_id !== sheet.primary_location_id) {
    details.push({
      group: "Locations",
      token: "primary",
      label: `Primary: ${original?.name || "Unset"} → ${next.locations.find((p) => p.id === next.primary_location_id)?.name}`,
    });
  }
  const referenced = (row: Scene, name: string) =>
    row.cast.some((n) => key(n) === name);
  for (const member of parsed.cast) {
    const name = key(member.name);
    const token = "cast:" + name;
    if (removed.has(token) || members.has(name)) continue;
    if (
      parsed.scenes.some((r) => referenced(r, name)) &&
      !rows.some(({ row }) => referenced(row, name))
    )
      continue;
    const old = next.cast.find((a) => key(a.name) === name);
    const person = old
      ? {
          ...old,
          character: old.character || member.character,
          time: old.time || member.time,
          day_offset: old.time ? old.day_offset : member.day_offset,
        }
      : { ...actor(), ...member };
    if (old) next.cast[next.cast.indexOf(old)] = person;
    else next.cast.push(person);
    members.set(name, person.id);
    const conflicts = [
      old?.character &&
        member.character &&
        old.character !== member.character &&
        member.character,
      old?.time &&
        member.time &&
        (old.time !== member.time || old.day_offset !== member.day_offset) &&
        member.time + (member.day_offset ? " (+1 day)" : ""),
    ].filter(Boolean);
    details.push({
      group: "Cast",
      token,
      label: `${person.name} · ${person.character || "Character pending"} · ${person.time || "Call pending"}${person.day_offset ? " (+1 day)" : ""} · ${old ? "reuse, fill blanks" : "new"}${conflicts.length ? " · keeping existing over " + conflicts.join(", ") : ""}`,
    });
  }
  for (const contact of parsed.contacts) {
    const token = "contact:" + key(contact.name) + ":" + key(contact.role);
    if (removed.has(token)) continue;
    const old = next.contacts.find(
      (c) =>
        key(c.name) === key(contact.name) && key(c.role) === key(contact.role),
    );
    const value = old
      ? { ...old, phone: old.phone || contact.phone }
      : { id: id(), ...contact };
    if (old) next.contacts[next.contacts.indexOf(old)] = value;
    else next.contacts.push(value);
    const conflict = old?.phone && contact.phone && old.phone !== contact.phone;
    details.push({
      group: "Contacts",
      token,
      label: `${value.name} · ${value.role} · ${value.phone || "Phone pending"} · ${old ? "reuse" : "new"}${conflict ? " · keeping existing over " + contact.phone : ""}`,
    });
  }
  const entries = rows.map(({ row: { location, cast, ...fields }, index }) => ({
    index,
    entry: {
      ...event(),
      ...fields,
      location_id: locations.get(key(location)) || "",
      cast_ids: [
        ...new Set(
          cast.map((n) => members.get(key(n))).filter((v): v is string => !!v),
        ),
      ],
    },
  }));
  if (entries.length)
    next.schedule = [...sheet.schedule, ...entries.map((r) => r.entry)].sort(
      (a, b) => order(a).localeCompare(order(b)),
    );
  const full =
    next.schedule.length > 400 ||
    next.locations.length > 40 ||
    next.cast.length > 200 ||
    next.contacts.length > 200;
  return { next, details, entries, warnings, full };
}

export type ImportChange = { before: Sheet; after: Sheet };
export function undoImport(
  current: Sheet,
  { before, after }: ImportChange,
): Sheet {
  // Reverse only fields written by this import. Preserve subsequent manual edits.
  function restore<T extends { id: string }>(
    now: T[],
    previous: T[],
    applied: T[],
  ) {
    return now.flatMap((item) => {
      const saved = applied.find((v) => v.id === item.id);
      if (!saved) return [item];
      const old = previous.find((v) => v.id === item.id);
      if (!old) return [];
      const copy = { ...item };
      for (const k of Object.keys(old) as (keyof T)[]) {
        if (item[k] === saved[k]) copy[k] = old[k];
      }
      return [copy];
    });
  }
  const locations = restore(
    current.locations,
    before.locations,
    after.locations,
  );
  if (!locations.length) locations.push(place());
  const cast = restore(current.cast, before.cast, after.cast);
  const contacts = restore(current.contacts, before.contacts, after.contacts);
  const primary =
    current.primary_location_id === after.primary_location_id
      ? before.primary_location_id
      : current.primary_location_id;
  const schedule = restore(current.schedule, before.schedule, after.schedule);
  const rank = new Map(before.schedule.map((row, i) => [row.id, i]));
  schedule.sort(
    (a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity),
  );
  return {
    ...current,
    general_call:
      current.general_call === after.general_call
        ? before.general_call
        : current.general_call,
    primary_location_id: locations.some((p) => p.id === primary)
      ? primary
      : locations[0].id,
    locations: locations.map((p) => ({
      ...p,
      contact_id: contacts.some((c) => c.id === p.contact_id)
        ? p.contact_id
        : "",
      emergency_id: contacts.some((c) => c.id === p.emergency_id)
        ? p.emergency_id
        : "",
    })),
    cast,
    contacts,
    schedule: schedule.map((e) => ({
      ...e,
      location_id: locations.some((p) => p.id === e.location_id)
        ? e.location_id
        : "",
      cast_ids: e.cast_ids.filter((v) => cast.some((a) => a.id === v)),
    })),
  };
}
