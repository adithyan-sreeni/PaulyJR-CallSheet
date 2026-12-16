import { z } from "zod";

export type Person = {
  id: string;
  name: string;
  character: string;
  time: string;
  day_offset: number;
  phone?: string;
  email?: string;
};
export type Contact = { id: string; name: string; role: string; phone: string };
export type Place = {
  id: string;
  name: string;
  address: string;
  reporting: string;
  parking: string;
  landmark: string;
  map_url: string;
  parking_url: string;
  lat: number | null;
  lon: number | null;
  contact_id: string;
  emergency_id: string;
};
export type Entry = {
  id: string;
  kind: string;
  number: string;
  description: string;
  time: string;
  day_offset: number;
  location_id: string;
  cast_ids: string[];
  script: string;
  share_script?: boolean;
};
export type Sheet = {
  title: string;
  shoot_date: string;
  general_call: string;
  primary_location_id: string;
  locations: Place[];
  cast: Person[];
  contacts: Contact[];
  schedule: Entry[];
  rain_note: string;
};

export const id = () => crypto.randomUUID();
export const place = (name = ""): Place => ({
  id: id(),
  name,
  address: "",
  reporting: "",
  parking: "",
  landmark: "",
  map_url: "",
  parking_url: "",
  lat: null,
  lon: null,
  contact_id: "",
  emergency_id: "",
});
export const actor = (): Person => ({
  id: id(),
  name: "",
  character: "",
  time: "06:00",
  day_offset: 0,
  phone: "",
  email: "",
});
export const event = (): Entry => ({
  id: id(),
  kind: "scene",
  number: "",
  description: "",
  time: "07:00",
  day_offset: 0,
  location_id: "",
  cast_ids: [],
  script: "",
  share_script: false,
});
export const todayInIndia = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

export function fresh(sample = false): Sheet {
  const p = place(sample ? "Mattancherry waterfront" : "");
  const d: Sheet = {
    title: sample ? "The last ferry" : "Untitled shoot",
    shoot_date: todayInIndia(),
    general_call: "06:00",
    primary_location_id: p.id,
    locations: [p],
    cast: [],
    contacts: [],
    schedule: [],
    rain_note: "",
  };
  if (!sample) return d;
  Object.assign(p, {
    address: "Mattancherry, Kochi, Kerala",
    reporting: "Meet the direction team at the jetty entrance.",
    landmark: "Boat jetty",
    lat: 9.959,
    lon: 76.259,
    contact_id: "unit",
    emergency_id: "safety",
  });
  d.contacts = [
    { id: "unit", name: "Leena Joseph", role: "Unit coordinator", phone: "" },
    { id: "safety", name: "Manu Roy", role: "Emergency contact", phone: "" },
  ];
  d.cast = [
    {
      ...actor(),
      id: "arun",
      name: "Arun Menon",
      character: "Ravi",
      time: "06:15",
    },
    {
      ...actor(),
      id: "meera",
      name: "Meera Das",
      character: "മീര",
      time: "06:30",
    },
  ];
  d.schedule = [
    {
      ...event(),
      number: "12A",
      description: "Ravi waits at the ferry steps",
      time: "07:00",
      location_id: p.id,
      cast_ids: ["arun"],
      script: "Ravi watches the empty jetty.",
    },
    {
      ...event(),
      number: "12B",
      description: "Meera arrives by boat",
      time: "09:15",
      cast_ids: ["arun", "meera"],
      location_id: p.id,
    },
    { ...event(), kind: "meal", description: "Lunch break", time: "13:00" },
    { ...event(), kind: "wrap", description: "Unit wrap", time: "17:30" },
  ];
  return d;
}
export const basics = z.object({
  title: z.string().trim().min(1, "Enter a film title"),
  shoot_date: z.iso.date(),
  general_call: z.iso.time({ precision: -1 }),
});
export function clock(time: string) {
  const [h, m] = time.split(":").map(Number);
  return (
    (h % 12 || 12) +
    ":" +
    String(m).padStart(2, "0") +
    (h >= 12 ? " PM" : " AM")
  );
}
export const dayLabel = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
export function calendarDay(date: string, offset: number) {
  const d = new Date(date + "T12:00:00Z");
  if (!Number.isFinite(d.getTime())) return "";
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}
export function maps(url: string, query: string) {
  return url.startsWith("https://")
    ? url
    : "https://www.google.com/maps/search/?api=1&query=" +
        encodeURIComponent(query);
}
export async function api(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
) {
  const baseUrl = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
  const res = await fetch(baseUrl + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(key ? { Authorization: "Bearer " + key } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw Error(
      Array.isArray(error.detail)
        ? error.detail
            .map(
              (d: { msg: string; loc: string[] }) =>
                d.loc.slice(1).join(".") + " " + d.msg,
            )
            .join("; ")
        : error.detail || "Could not reach the sheet server. Try again.",
    );
  }
  if (res.status === 204) return null;
  if (!res.headers.get("content-type")?.includes("application/json")) {
    throw Error("The app received a page instead of an API response. Check the backend URL.");
  }
  return res.json();
}
