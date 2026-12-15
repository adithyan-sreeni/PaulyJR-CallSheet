import { useState, useRef, useEffect, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { Plus, Trash2, X } from "lucide-react";
import {
  actor,
  event,
  place,
  id,
  type Sheet,
  type Place,
  type Entry,
} from "./data";

export function Field({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{name}</span>
      {children}
    </label>
  );
}
type Value = string | number;
function input(
  name: string,
  value: Value,
  change: (v: string) => void,
  type = "text",
) {
  return (
    <Field name={name}>
      <input
        type={type}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </Field>
  );
}
function choose(
  name: string,
  value: Value,
  options: [Value, string][],
  change: (v: string) => void,
) {
  return (
    <Field name={name}>
      <select value={value} onChange={(e) => change(e.target.value)}>
        {options.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </Field>
  );
}
export const tabs = [
  "Shoot day",
  "Schedule",
  "Cast",
  "Locations",
  "Contacts",
] as const;
export type Tab = (typeof tabs)[number];
export function Editor({
  s,
  set,
  close,
  initial,
}: {
  s: Sheet;
  set: (v: Sheet) => void;
  close: () => void;
  initial: Tab;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const [tab, select] = useState<Tab>(initial);
  const { register } = useForm({
    defaultValues: {
      title: s.title,
      shoot_date: s.shoot_date,
      general_call: s.general_call,
    },
  });
  const upd = <K extends keyof Sheet>(k: K, v: Sheet[K]) =>
    set({ ...s, [k]: v });
  function patch<K extends "cast" | "locations" | "contacts" | "schedule">(
    k: K,
    i: number,
    v: Partial<Sheet[K][number]>,
  ) {
    set({ ...s, [k]: s[k].map((x, j) => (i === j ? { ...x, ...v } : x)) });
  }
  const day = (v: number, cb: (n: number) => void) =>
    choose(
      "Shoot day",
      v,
      [
        [0, "Same day"],
        [1, "Following day"],
      ],
      (x) => cb(+x),
    );
  const contactOptions: [string, string][] = [
    ["", "Unassigned"],
    ...s.contacts.map((c) => [c.id, c.name] as [string, string]),
  ];
  const remove = (fn: () => void) => (
    <button
      type="button"
      className="icon-btn"
      aria-label="Remove entry"
      onClick={() => {
        if (confirm("Remove this entry?")) fn();
      }}
    >
      <Trash2 size={16} />
    </button>
  );
  const add = (label: string, fn: () => void) => (
    <button className="outline" type="button" onClick={fn}>
      <Plus size={16} />
      {label}
    </button>
  );
  return (
    <dialog
      ref={dialog}
      className="editor"
      aria-label="Edit call sheet"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <h2>Edit call sheet</h2>
        <button autoFocus onClick={close} aria-label="Close editor">
          <X size={20} />
        </button>
      </header>
      <nav>
        {tabs.map((t) => (
          <button key={t} aria-pressed={t === tab} onClick={() => select(t)}>
            {t}
          </button>
        ))}
      </nav>
      <section className="form-body">
        {tab === "Shoot day" && (
          <div className="fields">
            {(["title", "shoot_date", "general_call"] as const).map((k, i) => (
              <Field
                key={k}
                name={["Film title", "Shoot date", "General call"][i]}
              >
                <input
                  type={["text", "date", "time"][i]}
                  {...register(k, { onChange: (e) => upd(k, e.target.value) })}
                />
              </Field>
            ))}
            {choose(
              "Primary location",
              s.primary_location_id,
              s.locations.map((p) => [p.id, p.name || "Unnamed location"]),
              (v) => upd("primary_location_id", v),
            )}
            {input("Rain plan", s.rain_note, (v) => upd("rain_note", v))}
          </div>
        )}
        {tab === "Schedule" && (
          <>
            {s.schedule.map((e, i) => {
              const edit = (o: Partial<Entry>) => patch("schedule", i, o);
              return (
                <article key={e.id}>
                  <header>
                    <b>{e.description || "New schedule entry"}</b>
                    {remove(() =>
                      upd(
                        "schedule",
                        s.schedule.filter((x) => x.id !== e.id),
                      ),
                    )}
                  </header>
                  <div className="fields">
                    {choose(
                      "Entry type",
                      e.kind,
                      ["scene", "meal", "break", "move", "wrap"].map((k) => [
                        k,
                        k,
                      ]),
                      (v) =>
                        edit({
                          kind: v,
                          ...(v !== "scene"
                            ? {
                                cast_ids: [],
                                script: "",
                                share_script: false,
                                number: "",
                              }
                            : {}),
                        }),
                    )}
                    {input("Description", e.description, (v) =>
                      edit({ description: v }),
                    )}
                    {input(
                      "Start time",
                      e.time,
                      (v) => edit({ time: v }),
                      "time",
                    )}
                    {day(e.day_offset, (v) => edit({ day_offset: v }))}
                    {choose(
                      "Location",
                      e.location_id,
                      [
                        ["", "Primary location"],
                        ...s.locations.map(
                          (p) => [p.id, p.name] as [string, string],
                        ),
                      ],
                      (v) => edit({ location_id: v }),
                    )}
                    {e.kind === "scene" && (
                      <>
                        {input("Scene number", e.number, (v) =>
                          edit({ number: v }),
                        )}
                        <Field name="Scene script">
                          <textarea
                            value={e.script}
                            onChange={(x) => edit({ script: x.target.value })}
                          />
                        </Field>
                        <label>
                          <input
                            type="checkbox"
                            checked={!!e.share_script}
                            onChange={(x) =>
                              edit({ share_script: x.target.checked })
                            }
                          />{" "}
                          Include script in shared sheet
                        </label>
                        <fieldset>
                          <legend>Assigned cast</legend>
                          {s.cast.map((a) => (
                            <label key={a.id}>
                              <input
                                type="checkbox"
                                checked={e.cast_ids.includes(a.id)}
                                onChange={(x) =>
                                  edit({
                                    cast_ids: x.target.checked
                                      ? [...e.cast_ids, a.id]
                                      : e.cast_ids.filter((k) => k !== a.id),
                                  })
                                }
                              />
                              {a.name}
                            </label>
                          ))}
                        </fieldset>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
            {add("Add schedule entry", () =>
              upd("schedule", [...s.schedule, event()]),
            )}
          </>
        )}
        {tab === "Cast" && (
          <>
            {s.cast.map((a, i) => (
              <article key={a.id}>
                <header>
                  <b>{a.name || "New cast member"}</b>
                  {remove(() =>
                    set({
                      ...s,
                      cast: s.cast.filter((c) => c.id !== a.id),
                      schedule: s.schedule.map((e) => ({
                        ...e,
                        cast_ids: e.cast_ids.filter((c) => c !== a.id),
                      })),
                    }),
                  )}
                </header>
                <div className="fields">
                  {input("Actor name", a.name, (v) =>
                    patch("cast", i, { name: v }),
                  )}
                  {input("Character", a.character, (v) =>
                    patch("cast", i, { character: v }),
                  )}
                  {input(
                    "Call time",
                    a.time,
                    (v) => patch("cast", i, { time: v }),
                    "time",
                  )}
                  {day(a.day_offset, (v) =>
                    patch("cast", i, { day_offset: v }),
                  )}
                  {input(
                    "Phone · private",
                    a.phone || "",
                    (v) => patch("cast", i, { phone: v }),
                    "tel",
                  )}
                  {input(
                    "Email · private",
                    a.email || "",
                    (v) => patch("cast", i, { email: v }),
                    "email",
                  )}
                </div>
              </article>
            ))}
            {add("Add cast member", () => upd("cast", [...s.cast, actor()]))}
          </>
        )}
        {tab === "Locations" && (
          <>
            {s.locations.map((p, i) => (
              <article key={p.id}>
                <header>
                  <b>{p.name || "New location"}</b>
                  {p.id !== s.primary_location_id &&
                    remove(() =>
                      set({
                        ...s,
                        locations: s.locations.filter((l) => l.id !== p.id),
                        schedule: s.schedule.map((e) => ({
                          ...e,
                          location_id:
                            e.location_id === p.id ? "" : e.location_id,
                        })),
                      }),
                    )}
                </header>
                <div className="fields">
                  {(
                    [
                      ["name", "Location name"],
                      ["address", "Address"],
                      ["landmark", "Landmark"],
                      ["reporting", "Reporting instructions"],
                      ["map_url", "Shoot map link (HTTPS)"],
                      ["parking", "Parking instructions"],
                      ["parking_url", "Parking map link (HTTPS)"],
                    ] as const
                  ).map(([k, label]) => (
                    <div key={k}>
                      {input(label, p[k], (v) =>
                        patch("locations", i, { [k]: v }),
                      )}
                    </div>
                  ))}
                  {(["lat", "lon"] as const).map((k, i2) => (
                    <div key={k}>
                      {input(
                        ["Weather latitude", "Weather longitude"][i2],
                        p[k] ?? "",
                        (v) =>
                          patch("locations", i, {
                            [k]: v === "" ? null : Number(v),
                          } as Partial<Place>),
                        "number",
                      )}
                    </div>
                  ))}
                  {choose(
                    "Location contact",
                    p.contact_id,
                    contactOptions,
                    (v) => patch("locations", i, { contact_id: v }),
                  )}
                  {choose(
                    "Emergency contact",
                    p.emergency_id,
                    contactOptions,
                    (v) => patch("locations", i, { emergency_id: v }),
                  )}
                </div>
              </article>
            ))}
            {add("Add location", () =>
              upd("locations", [...s.locations, place()]),
            )}
          </>
        )}
        {tab === "Contacts" && (
          <>
            {s.contacts.map((c, i) => (
              <article key={c.id}>
                <header>
                  <b>{c.name || "New contact"}</b>
                  {remove(() =>
                    set({
                      ...s,
                      contacts: s.contacts.filter((x) => x.id !== c.id),
                      locations: s.locations.map((p) => ({
                        ...p,
                        contact_id: p.contact_id === c.id ? "" : p.contact_id,
                        emergency_id:
                          p.emergency_id === c.id ? "" : p.emergency_id,
                      })),
                    }),
                  )}
                </header>
                <div className="fields">
                  {input("Name", c.name, (v) =>
                    patch("contacts", i, { name: v }),
                  )}
                  {input("Responsibility", c.role, (v) =>
                    patch("contacts", i, { role: v }),
                  )}
                  {input(
                    "Production phone · shared",
                    c.phone,
                    (v) => patch("contacts", i, { phone: v }),
                    "tel",
                  )}
                </div>
              </article>
            ))}
            {add("Add production contact", () =>
              upd("contacts", [
                ...s.contacts,
                { id: id(), name: "", role: "", phone: "" },
              ]),
            )}
          </>
        )}
      </section>
      <footer>
        <small>Draft saved as you type on this device</small>
        <button className="dark" onClick={close}>
          Done
        </button>
      </footer>
    </dialog>
  );
}
