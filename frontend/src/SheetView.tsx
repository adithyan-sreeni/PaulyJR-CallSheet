import { useEffect, useState } from "react";
import {
  CalendarDays,
  Clapperboard,
  Clock3,
  CloudSun,
  MapPin,
  ArrowUpRight,
  Users,
  Pencil,
  ListOrdered,
  Phone,
  Coffee,
  Flag,
} from "lucide-react";
import { clock, dayLabel, maps, type Place, type Sheet } from "./data";
import type { Tab } from "./Editor";

function Weather({ p, date }: { p: Place; date: string }) {
  const [forecast, set] = useState("");
  useEffect(() => {
    const ac = new AbortController();
    set("");
    if (p.lat != null && p.lon != null && date) {
      const timer = setTimeout(() => ac.abort(), 8000);
      const params = new URLSearchParams({
        latitude: String(p.lat),
        longitude: String(p.lon),
        start_date: date,
        end_date: date,
        timezone: "Asia/Kolkata",
        daily:
          "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
      });
      fetch("https://api.open-meteo.com/v1/forecast?" + params, {
        signal: ac.signal,
      })
        .then(async (r) => {
          if (!r.ok) throw Error();
          const { daily: d } = await r.json();
          const hi = d.temperature_2m_max[0],
            lo = d.temperature_2m_min[0],
            rain = d.precipitation_probability_max[0],
            code = d.weather_code[0];
          if (![hi, lo, rain, code].every(Number.isFinite)) throw Error();
          const condition =
            code === 0
              ? "Clear"
              : code < 4
                ? "Cloudy"
                : code < 50
                  ? "Fog"
                  : code < 70
                    ? "Rain"
                    : code < 80
                      ? "Snow"
                      : code < 90
                        ? "Showers"
                        : "Thunderstorms";
          set(
            condition +
              " · " +
              lo +
              "–" +
              hi +
              " °C · " +
              rain +
              "% rain · Updated " +
              new Date().toLocaleTimeString("en-IN", {
                timeZone: "Asia/Kolkata",
                hour: "2-digit",
                minute: "2-digit",
              }) +
              " IST",
          );
        })
        .catch(() => {
          if (!ac.signal.aborted) set("Forecast unavailable");
        })
        .finally(() => clearTimeout(timer));
      ac.signal.addEventListener("abort", () => set("Forecast unavailable"), {
        once: true,
      });
      return () => {
        clearTimeout(timer);
        ac.abort();
      };
    }
    set("Add coordinates to see the forecast");
  }, [p.lat, p.lon, date]);
  return (
    <div className="weather">
      <CloudSun size={22} />
      <div>
        <strong>Weather</strong>
        <small>{forecast || "Loading forecast…"}</small>
        <a href="https://open-meteo.com/">Open-Meteo</a>
      </div>
    </div>
  );
}

export function SheetView({
  s,
  edit,
  shared = false,
}: {
  s: Sheet;
  edit?: (t: Tab) => void;
  shared?: boolean;
}) {
  const [filter, setFilter] = useState("All"),
    [locId, location] = useState("");
  const primary =
    s.locations.find((l) => l.id === s.primary_location_id) || s.locations[0];
  const p = s.locations.find((l) => l.id === locId) || primary;
  const pencil = (tab: Tab) =>
    edit && (
      <button
        className="icon-btn"
        aria-label={"Edit " + tab}
        onClick={() => edit(tab)}
      >
        <Pencil size={15} />
      </button>
    );
  const rows = [
    ...s.cast.map((a) => ({
      id: "cast-" + a.id,
      time: a.time,
      day: a.day_offset,
      kind: "cast",
      label: a.name,
      sub: a.character,
      script: "",
    })),
    ...s.schedule.map((e) => ({
      id: "event-" + e.id,
      time: e.time,
      day: e.day_offset,
      kind: e.kind,
      label: e.description,
      sub: [
        e.number && "Scene " + e.number,
        ...s.cast.filter((a) => e.cast_ids.includes(a.id)).map((a) => a.name),
        s.locations.find((l) => l.id === e.location_id)?.name,
      ]
        .filter(Boolean)
        .join(" · "),
      script: e.share_script || shared ? e.script : "",
    })),
  ].sort(
    (a, b) =>
      a.day - b.day || a.time.localeCompare(b.time) || a.id.localeCompare(b.id),
  );
  return (
    <>
      <div className="summary">
        <div>
          <span className="meta">
            <CalendarDays />
            {s.shoot_date ? dayLabel(s.shoot_date) : "Set shoot date"}
          </span>
          <h1>{s.title || "Untitled shoot"}</h1>
          <span className="meta">
            <MapPin />
            {primary.name || "Choose a location"}
            {primary.address && " · " + primary.address}
          </span>
        </div>
        <div className="call">
          <span>
            <Clock3 size={16} /> General call
          </span>
          <strong>{s.general_call ? clock(s.general_call) : "—"}</strong>
          <small>India Standard Time</small>
        </div>
      </div>
      <div className="columns">
        <div>
          <section className="panel">
            <div className="panel-head">
              <ListOrdered />
              <h2>Daily schedule</h2>
              {pencil("Schedule")}
            </div>
            <div className="filters noprint">
              {["All", "Scenes", "Cast calls"].map((f) => (
                <button
                  key={f}
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="timeline">
              {rows.map((r) => (
                <div
                  className={
                    "row " +
                    (filter === "All" ||
                    (filter === "Scenes"
                      ? r.kind === "scene"
                      : r.kind === "cast")
                      ? ""
                      : "filtered")
                  }
                  key={r.id}
                  id={r.id}
                >
                  <time>
                    {r.time ? clock(r.time) : "—"}
                    {r.day === 1 && <small>Next day</small>}
                  </time>
                  <div className={"mark " + r.kind}>
                    {r.kind === "scene" ? (
                      <Clapperboard />
                    ) : r.kind === "cast" ? (
                      <Users />
                    ) : r.kind === "meal" || r.kind === "break" ? (
                      <Coffee />
                    ) : (
                      <Flag />
                    )}
                  </div>
                  <div>
                    <small>{r.kind === "cast" ? "Cast call" : r.kind}</small>
                    <b>{r.label || "Untitled entry"}</b>
                    {r.sub && <span>{r.sub}</span>}
                    {r.script && <p className="script">{r.script}</p>}
                  </div>
                </div>
              ))}
            </div>
            {!rows.some(
              (r) =>
                filter === "All" ||
                (filter === "Scenes" ? r.kind === "scene" : r.kind === "cast"),
            ) && <p className="pad noprint">No entries in this view.</p>}
          </section>
          <section className="panel">
            <div className="panel-head">
              <Users />
              <h2>Cast list</h2>
              {pencil("Cast")}
            </div>
            {s.cast.map((a) => (
              <div className="castline" key={a.id}>
                <b>{a.name}</b>
                <span>{a.character}</span>
                <time>
                  {clock(a.time)}
                  {a.day_offset ? " (+1)" : ""}
                </time>
              </div>
            ))}
            {!s.cast.length && <p className="pad">No cast assigned.</p>}
          </section>
        </div>
        <aside>
          <section className="panel">
            <div className="panel-head">
              <MapPin />
              <h2>Location brief</h2>
              {pencil("Locations")}
            </div>
            {s.locations.length > 1 && (
              <select
                aria-label="Location forecast"
                value={p.id}
                onChange={(e) => location(e.target.value)}
              >
                {s.locations.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            )}
            {s.locations.map((l) => (
              <div
                key={l.id}
                className={"brief " + (p.id !== l.id ? "filtered" : "")}
              >
                <h3>{l.name || "Location pending"}</h3>
                <p>{l.address}</p>
                {l.landmark && <p>Landmark · {l.landmark}</p>}
                {l.reporting && <p>{l.reporting}</p>}
                {(l.name || l.map_url) && (
                  <a
                    href={maps(l.map_url, l.name + " " + l.address)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Shooting location <ArrowUpRight />
                  </a>
                )}
                {(l.parking || l.parking_url) && (
                  <>
                    <h4>Parking</h4>
                    <p>{l.parking}</p>
                    <a
                      href={maps(l.parking_url, l.parking + " " + l.name)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Parking directions <ArrowUpRight />
                    </a>
                  </>
                )}
                {[l.contact_id, l.emergency_id].map((key, i) => {
                  const c = s.contacts.find((x) => x.id === key);
                  return (
                    c && (
                      <p key={i}>
                        <b>{i ? "Emergency" : "Location contact"}</b> · {c.name}{" "}
                        {c.phone && <a href={"tel:" + c.phone}>{c.phone}</a>}
                      </p>
                    )
                  );
                })}
              </div>
            ))}
            <Weather p={p} date={s.shoot_date} />
            {s.rain_note && <p className="pad">Rain plan · {s.rain_note}</p>}
          </section>
          <section className="panel">
            <div className="panel-head">
              <Phone />
              <h2>Production contacts</h2>
              {pencil("Contacts")}
            </div>
            {s.contacts.map((c) => (
              <div className="contact" key={c.id}>
                <small>{c.role}</small>
                <b>{c.name}</b>
                {c.phone && <a href={"tel:" + c.phone}>{c.phone}</a>}
              </div>
            ))}
            {!s.contacts.length && <p className="pad">No contacts listed.</p>}
          </section>
        </aside>
      </div>
    </>
  );
}
