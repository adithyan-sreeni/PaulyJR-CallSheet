import { useState, useRef, useEffect, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { libraryFor, type Draft, type Library } from "./movieBook";
import { LocationPicker } from "./LocationPicker";
import { ConfirmRemoval } from "./ConfirmRemoval";
import { Plus, Trash2, X } from "lucide-react";
import {
  actor,
  api,
  event,
  place,
  id,
  type Sheet,
  calendarDay,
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
type Scene = Pick<Entry, "kind" | "number" | "description" | "time" | "day_offset">;

function SceneImport({
  initialText,
  schedule,
  apply,
}: {
  initialText?: string;
  schedule: Entry[];
  apply: (rows: Entry[]) => void;
}) {
  const [text, setText] = useState(initialText ?? "");
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialText && initialText.length <= 12000) void preview(initialText);
  }, [initialText]);

  async function preview(text: string) {
    setBusy(true);
    setError("");
    try {
      const result = await api("/parse-scenes", "POST", { text });
      setScenes(result.scenes);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not read the scene list.",
      );
    } finally {
      setBusy(false);
    }
  }

  const tooLong = text.length > 12000;
  const overLimit = schedule.length + scenes.length > 400;
  return (
    <details className="mb-4" open={!!initialText}>
      <summary className="cursor-pointer font-semibold">
        Paste scene list with AI
      </summary>
      <div className="grid gap-3 mt-3">
        <Field name="Only the pasted text is sent to OpenAI">
          <textarea
            rows={4}
            placeholder={
              "07:00 Scene 12A – Ravi waits at the jetty\n09:15 Scene 12B – Meera arrives"
            }
            value={text}
            readOnly={busy}
            onChange={(e) => {
              setText(e.target.value);
              setScenes([]);
              setError("");
            }}
          />
        </Field>
        {tooLong && (
          <p role="alert">Paste up to 12,000 characters at a time.</p>
        )}
        {error && <p role="alert">{error}</p>}
        {scenes.length ? (
          <>
            <ul className="text-sm wrap-anywhere">
              {scenes.map((scene, i) => (
                <li key={i}>
                  {scene.time || "Time pending"}
                  {scene.day_offset ? " (+1 day)" : ""}
                  {" · "}
                  {scene.kind === "scene" ? "Scene " + (scene.number || "—") : scene.kind}
                  {" · "}
                  {scene.description || "Description pending"}
                </li>
              ))}
            </ul>
            {overLimit ? (
              <p role="alert">
                A schedule can have up to 400 entries. Paste fewer scenes.
              </p>
            ) : (
              <button
                className="dark"
                onClick={() => {
                  apply([
                    ...schedule,
                    ...scenes.map((scene) => ({ ...event(), ...scene })),
                  ]);
                  setScenes([]);
                  setText("");
                }}
              >
                Append {scenes.length}{" "}
                {scenes.length === 1 ? "entry" : "entries"}
              </button>
            )}
          </>
        ) : (
          <button disabled={busy || tooLong || !text.trim()} onClick={() => preview(text)}>
            {busy ? "Reading scenes…" : "Preview scenes"}
          </button>
        )}
      </div>
    </details>
  );
}

export const tabs = [
  "Locations",
  "Cast",
  "Shoot day",
  "Schedule",
  "Contacts",
] as const;
export type Tab = (typeof tabs)[number];
export function Editor({
  s,
  set,
  saveRemoval,
  close,
  initial,
  sceneList,
  anchor,
  siblings,
  savedId,
}: {
  anchor?: Draft;
  siblings: Draft[];
  savedId?: string;
  s: Sheet;
  set: (v: Sheet) => void;
  saveRemoval: (v: Sheet) => Promise<void>;
  close: () => void;
  initial: Tab;
  sceneList?: string;
}) {
  // Sibling sheets are fixed while this modal is open. Build the library once per opening.
  const [local] = useState(() => siblings.slice().reverse());
  const [library, setLibrary] = useState(() =>
    libraryFor(local.map((d) => d.body)),
  );
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (!anchor?.id) return;
    let live = true;
    api("/sheets/" + anchor.id + "/library")
      .then((rows: (Library & { id: string })[]) => {
        if (!live) return;
        const pending = local.filter((d) => d.saved !== JSON.stringify(d.body));
        setLibrary(
          libraryFor([
            ...pending.map((d) => d.body),
            ...rows.filter(
              (row) =>
                row.id !== savedId && !pending.some((d) => d.id === row.id),
            ),
          ]),
        );
      })
      .catch(() => live && setOffline(true));
    return () => {
      live = false;
    };
  }, [anchor?.id, savedId, local]);
  function reuse<K extends keyof Library>(
    key: K,
    label: string,
    addItem: (item: Library[K][number]) => void,
  ) {
    const items = library[key].filter(
      (item) => !s[key].some((x) => x.id === item.id),
    );
    if (!items.length) return null;
    const options: [string, string][] = items.map((item) => {
      const detail =
        "character" in item
          ? item.character
          : "role" in item
            ? item.role
            : item.address;
      return [item.id, [item.name, detail].filter(Boolean).join(" · ")];
    });
    options.unshift(["", "Select from this movie…"]);
    return (
      <div className="reuse">
        {choose(label, "", options, (value) => {
          const item = items.find((x) => x.id === value);
          if (item) addItem(item as Library[K][number]);
        })}
      </div>
    );
  }
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const [tab, select] = useState<Tab>(initial);
  const [importText, setImportText] = useState(sceneList);
  const [removal, askRemoval] = useState<{
    item: string;
    body: Sheet;
    detail?: string;
  }>();
  const [removed, setRemoved] = useState<{ item: string }>();
  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(() => setRemoved(undefined), 6000);
    return () => clearTimeout(timer);
  }, [removed]);
  const { register } = useForm({
    defaultValues: {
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
  const day = (label: string, v: number, cb: (n: number) => void) =>
    choose(
      label,
      v,
      [
        [
          0,
          [calendarDay(s.shoot_date, 0), "Shoot date"]
            .filter(Boolean)
            .join(" · "),
        ],
        [
          1,
          [calendarDay(s.shoot_date, 1), "After midnight"]
            .filter(Boolean)
            .join(" · "),
        ],
      ],
      (x) => cb(Number(x)),
    );
  const remove = (item: string, nextBody: () => Sheet, detail?: string) => (
    <button
      type="button"
      className="icon-btn"
      aria-label={"Remove " + item}
      onClick={() => askRemoval({ item, body: nextBody(), detail })}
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
          <button key={t} aria-pressed={t === tab} onClick={() => {
            if (t !== tab) setImportText(undefined);
            select(t);
          }}>
            {t}
          </button>
        ))}
      </nav>
      <section key={tab} className="form-body">
        {offline && (
          <small role="status">
            Movie library offline. Showing entries available on this device.
          </small>
        )}
        {tab === "Shoot day" && (
          <div className="fields">
            {(["shoot_date", "general_call"] as const).map((k, i) => (
              <Field key={k} name={["Shoot date", "General call"][i]}>
                <input
                  type={["date", "time"][i]}
                  {...register(k, { onChange: (e) => upd(k, e.target.value) })}
                />
              </Field>
            ))}
          </div>
        )}
        {tab === "Schedule" && (
          <>
            <SceneImport
              initialText={importText}
              schedule={s.schedule}
              apply={(rows) => upd("schedule", rows)}
            />
            {s.schedule.map((e, i) => {
              const edit = (o: Partial<Entry>) => patch("schedule", i, o);
              return (
                <article key={e.id}>
                  <header>
                    <b>{e.description || "New schedule entry"}</b>
                    {remove("entry", () => ({
                      ...s,
                      schedule: s.schedule.filter((x) => x.id !== e.id),
                    }))}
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
                    {day("Entry date", e.day_offset, (v) =>
                      edit({ day_offset: v }),
                    )}
                    {choose(
                      "Location",
                      e.location_id,
                      [
                        [
                          "",
                          "Primary · " +
                            (s.locations.find(
                              (p) => p.id === s.primary_location_id,
                            )?.name || "First location"),
                        ],
                        ...s.locations.map(
                          (p, j) =>
                            [p.id, p.name || `Location ${j + 1}`] as [
                              string,
                              string,
                            ],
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
                          Make this script public
                        </label>
                        <fieldset>
                          <legend>Assigned cast</legend>
                          {!s.cast.length && (
                            <button
                              type="button"
                              onClick={() => select("Cast")}
                            >
                              Add cast first
                            </button>
                          )}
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
                              {a.name || "Unnamed cast member"}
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
            {reuse("cast", "Add from movie cast", (a) =>
              upd("cast", [
                ...s.cast,
                { ...a, time: s.general_call || "06:00", day_offset: 0 },
              ]),
            )}
            {s.cast.map((a, i) => (
              <article key={a.id}>
                <header>
                  <b>{a.name || "New cast member"}</b>
                  {remove(
                    "cast member",
                    () => ({
                      ...s,
                      cast: s.cast.filter((c) => c.id !== a.id),
                      schedule: s.schedule.map((e) => ({
                        ...e,
                        cast_ids: e.cast_ids.filter((c) => c !== a.id),
                      })),
                    }),
                    "This also removes their assignments from this sheet’s schedule.",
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
                  {day("Call date", a.day_offset, (v) =>
                    patch("cast", i, { day_offset: v }),
                  )}
                  {input(
                    "Phone · editor only",
                    a.phone || "",
                    (v) => patch("cast", i, { phone: v }),
                    "tel",
                  )}
                  {input(
                    "Email · editor only",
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
            {reuse("locations", "Add from movie locations", (p) => {
              const location = { ...p, contact_id: "", emergency_id: "" };
              const blank = s.locations.find(
                (x) =>
                  !x.name &&
                  !x.address &&
                  !x.landmark &&
                  !x.reporting &&
                  !x.map_url &&
                  x.lat == null,
              );
              if (!blank) return upd("locations", [...s.locations, location]);
              // Replace the empty starter row and keep any scenes already assigned to it.
              set({
                ...s,
                locations: s.locations.map((x) => (x === blank ? location : x)),
                primary_location_id:
                  blank.id === s.primary_location_id
                    ? p.id
                    : s.primary_location_id,
                schedule: s.schedule.map((e) =>
                  e.location_id === blank.id ? { ...e, location_id: p.id } : e,
                ),
              });
            })}
            {s.locations.map((p, i) => (
              <article key={p.id}>
                <header>
                  <b>{p.name || "New location"}</b>
                  {s.locations.length > 1 &&
                    (p.id === s.primary_location_id ? (
                      <small>Primary location</small>
                    ) : (
                      <button
                        type="button"
                        onClick={() => upd("primary_location_id", p.id)}
                      >
                        Set as primary
                      </button>
                    ))}
                  {p.id !== s.primary_location_id &&
                    remove("location", () => ({
                      ...s,
                      locations: s.locations.filter((l) => l.id !== p.id),
                      schedule: s.schedule.map((e) => ({
                        ...e,
                        location_id: e.location_id === p.id ? "" : e.location_id,
                      })),
                    }))}
                </header>
                <div className="fields">
                  {(
                    [
                      ["name", "Location name"],
                      ["address", "Address"],
                      ["landmark", "Landmark"],
                      ["reporting", "Reporting instructions"],
                    ] as const
                  ).map(([k, label]) => (
                    <div key={k}>
                      {input(label, p[k], (v) =>
                        patch("locations", i, { [k]: v }),
                      )}
                    </div>
                  ))}
                  <LocationPicker
                    place={p}
                    onPick={(v) => patch("locations", i, v)}
                  />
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
            {reuse("contacts", "Add from movie contacts", (c) =>
              upd("contacts", [...s.contacts, { ...c }]),
            )}
            {s.contacts.map((c, i) => (
              <article key={c.id}>
                <header>
                  <b>{c.name || "New contact"}</b>
                  {remove("contact", () => ({
                    ...s,
                    contacts: s.contacts.filter((x) => x.id !== c.id),
                    locations: s.locations.map((p) => ({
                      ...p,
                      contact_id: p.contact_id === c.id ? "" : p.contact_id,
                      emergency_id: p.emergency_id === c.id ? "" : p.emergency_id,
                    })),
                  }))}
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
        <small>
          {removed ? (
            <span className="notice" role="status">Removed {removed.item}.</span>
          ) : (
            "Closing saves your edits for everyone."
          )}
        </small>
        <button className="dark" onClick={close}>
          Done
        </button>
      </footer>
      {removal && (
        <ConfirmRemoval
          title={"Remove " + removal.item}
          detail={removal.detail}
          close={() => askRemoval(undefined)}
          confirm={async () => {
            await saveRemoval(removal.body);
            setRemoved({ item: removal.item });
          }}
        />
      )}
    </dialog>
  );
}
