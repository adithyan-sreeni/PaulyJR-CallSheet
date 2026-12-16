"""One read-only collection of call-sheet tools per assistant request."""

import re
from datetime import date, time, timedelta
from itertools import islice
from typing import NamedTuple

import requests
from agents import function_tool


class Entry(NamedTuple):
    anchor: str
    label: str
    text: str
    keywords: str = ""


class SheetRecord(NamedTuple):
    sheet_id: str
    version: int | None
    body: dict


def words(text):
    return set(re.findall(r"\w+", text.casefold()))


def when(sheet, entry):
    if not entry["time"]:
        return "Time pending"
    if not sheet["shoot_date"]:
        return f"{entry['time']} IST (shoot date pending)"
    day = date.fromisoformat(sheet["shoot_date"]) + timedelta(days=entry["day_offset"])
    return f"{day} {entry['time']} IST"


def date_label(day):
    return f"{day.day} {day:%B %Y}"


def venue(sheet, location_id=""):
    key = location_id or sheet["primary_location_id"]
    return next((p for p in sheet["locations"] if p["id"] == key), {})


def timeline(sheet):
    return sorted(sheet["schedule"], key=lambda e: (e["day_offset"], e["time"]))


def event_label(event):
    return f"Scene {event['number']}" if event["number"] else event["description"]


def event_details(sheet, event):
    place = venue(sheet, event["location_id"])
    cast = ", ".join(
        f"{a['name']} ({a['character']})"
        for a in sheet["cast"]
        if a["id"] in event["cast_ids"]
    )
    fields = [
        when(sheet, event),
        event["kind"],
        event["description"],
        place.get("name"),
        place.get("address"),
        cast,
    ]
    return " · ".join(filter(None, fields))


def forecast(place, day):
    if place.get("lat") is None or place.get("lon") is None or not day:
        return "Forecast unavailable. A map pin and shoot date are required."
    params = {
        "latitude": place["lat"],
        "longitude": place["lon"],
        "start_date": day,
        "end_date": day,
        "timezone": "Asia/Kolkata",
        "daily": "temperature_2m_min,temperature_2m_max,precipitation_probability_max,weather_code",
    }
    try:
        response = requests.get(
            "https://api.open-meteo.com/v1/forecast",
            params=params,
            timeout=6,
            allow_redirects=False,
        )
        response.raise_for_status()
        daily = response.json()["daily"]
        low, high, rain, code = [
            daily[field][0] for field in params["daily"].split(",")
        ]
        if None in (low, high, rain, code) or daily["time"][0] != day:
            return "Forecast unavailable for this date."
    except (requests.RequestException, ValueError, KeyError, IndexError, TypeError):
        return "Forecast unavailable from Open-Meteo."
    return (
        f"Open-Meteo daily forecast · {low}–{high} °C · "
        f"{rain}% precipitation probability · WMO weather code {code}"
    )


class SheetTools:
    def __init__(self, sheets, *, movie_scope=False):
        self.sheets = [SheetRecord(*record) for record in sheets]
        self.sources = []
        self.missing_dates = set()
        dates = sorted(
            {sheet["shoot_date"] for _, _, sheet in self.sheets if sheet["shoot_date"]}
        )
        self.day_numbers = (
            {day: i for i, day in enumerate(dates, 1)} if movie_scope else {}
        )

    def registered(self):
        return [
            function_tool(method)
            for method in (
                self.get_sheet_details,
                self.get_schedule,
                self.get_cast,
                self.get_contacts,
                self.get_locations,
                self.get_script,
                self.get_weather,
            )
        ]

    def _sheets(self, film, shoot_date):
        titles = words(film)
        for record in self.sheets:
            if shoot_date and record.body["shoot_date"] != shoot_date:
                continue
            if titles.issubset(words(record.body["title"])):
                yield record

    def _cite(self, record, entry):
        sheet_id, version, sheet = record
        source = {
            "sheet": sheet_id,
            "version": version,
            "date": sheet["shoot_date"],
            "title": sheet["title"] or "Untitled shoot",
            "anchor": entry.anchor,
            "label": entry.label,
            "text": entry.text,
        }
        if source not in self.sources:
            self.sources.append(source)
        # Keep the full source for the browser and bound the excerpt sent to the model.
        return {
            "source": self.sources.index(source) + 1,
            "film": source["title"],
            "date": source["date"],
            "entry": entry.label,
            "excerpt": entry.text[:1800],
        }

    def _find(self, entries, query, film, shoot_date):
        terms = words(query)
        results, alternatives = [], []
        for record in self._sheets(film, shoot_date):
            for entry in entries(record.body):
                if not terms.issubset(words(entry.label + " " + entry.keywords)):
                    if len(alternatives) < 12:
                        alternatives.append(entry.label)
                    continue
                if len(results) == 12:
                    return {
                        "results": results,
                        "more": "Narrow by shoot date or search term.",
                    }
                results.append(self._cite(record, entry))
        if results:
            return results
        return {
            "message": "No matches. Remove optional filters or try one of the available labels.",
            "available": alternatives,
        }

    def _sheet_details(self, sheet):
        primary = venue(sheet)
        location = primary.get("name") or primary.get("address") or "pending"
        call = "pending"
        if sheet["general_call"]:
            clock = time.fromisoformat(sheet["general_call"])
            call = clock.strftime("%I:%M %p").lstrip("0") + " IST"
        number = self.day_numbers.get(sheet["shoot_date"])
        return Entry(
            "sheet-summary",
            f"Shoot day {number}" if number else "Shoot day",
            f"General call {call} · Primary location {location} · "
            f"Schedule entries {len(sheet['schedule'])} · Cast {len(sheet['cast'])} · "
            f"Contacts {len(sheet['contacts'])}",
        )

    def _missing_sheet(self, shoot_date):
        try:
            day = date.fromisoformat(shoot_date)
        except ValueError:
            return {"message": "No matching sheet. Use an ISO shoot date (YYYY-MM-DD)."}
        if any(record.body["shoot_date"] == day.isoformat() for record in self.sheets):
            return {"message": "No sheets match the movie filter for this date."}
        label = date_label(day)
        self.missing_dates.add(label)
        return {
            "status": "no_sheet",
            "message": f"No sheet for {label} in the selected sheets.",
        }

    def get_sheet_details(self, film: str = "", shoot_date: str = ""):
        """Read shoot dates, day numbers, general calls, primary locations and row counts, including empty sheets."""
        result = self._find(
            lambda sheet: (self._sheet_details(sheet),), "", film, shoot_date
        )
        if shoot_date and isinstance(result, dict) and not result.get("results"):
            return self._missing_sheet(shoot_date)
        return result

    def get_schedule(self, query: str = "", film: str = "", shoot_date: str = ""):
        """Find events by date, scene, actor, place or activity. Empty query lists the schedule. Reports an empty schedule or missing sheet separately."""

        records = list(self._sheets(film, shoot_date))
        if not records and shoot_date:
            return self._missing_sheet(shoot_date)
        if records and not any(record.body["schedule"] for record in records):
            dates = {record.body["shoot_date"] for record in records}
            day = next(iter(dates)) if len(dates) == 1 else ""
            label = date_label(date.fromisoformat(day)) if day else "the selected sheets"
            return {
                "status": "empty_schedule",
                "message": f"Nothing is scheduled yet for {label}.",
                "sheets": [
                    self._cite(record, self._sheet_details(record.body))
                    for record in records[:12]
                ],
            }

        def entries(sheet):
            for event in timeline(sheet):
                label = event_label(event)
                if label:
                    details = event_details(sheet, event)
                    yield Entry("event-" + event["id"], label, details, details)

        return self._find(entries, query, film, shoot_date)

    def get_cast(self, query: str = "", film: str = "", shoot_date: str = ""):
        """Find a cast member by name or character, with individual call time and assigned scenes. Empty query lists cast members."""

        def entries(sheet):
            events = timeline(sheet)
            for actor in sheet["cast"]:
                name, role = actor["name"], actor["character"]
                if not (name or role):
                    continue
                details = [f"Character {role or 'pending'} · Call {when(sheet, actor)}"]
                for event in events:
                    if actor["id"] in event["cast_ids"] and event_label(event):
                        place = venue(sheet, event["location_id"])
                        details.append(
                            f"{event_label(event)} · {event['description']} · {when(sheet, event)} · {place.get('name', '')}"
                        )
                yield Entry(
                    "cast-" + actor["id"], name or role, "\n".join(details), role
                )

        return self._find(entries, query, film, shoot_date)

    def get_contacts(self, query: str = "", film: str = "", shoot_date: str = ""):
        """Find listed production and emergency contact numbers by name or responsibility. Empty query lists contacts."""

        def entries(sheet):
            for contact in sheet["contacts"]:
                name, role = contact["name"], contact["role"]
                if name or role:
                    phone = contact["phone"] or "Phone not listed"
                    yield Entry(
                        "contact-" + contact["id"],
                        name or role,
                        f"{role} · {phone}",
                        role,
                    )

        return self._find(entries, query, film, shoot_date)

    def get_locations(self, query: str = "", film: str = "", shoot_date: str = ""):
        """Read venue addresses, landmarks and reporting instructions. Use get_schedule to identify a scene's venue. Empty query lists all locations."""

        def entries(sheet):
            for place in sheet["locations"]:
                primary = place["id"] == sheet["primary_location_id"]
                text = (
                    f"{'Primary location' if primary else 'Location'} · Address {place['address'] or 'pending'}"
                    f" · Landmark {place['landmark'] or 'pending'} · Reporting {place['reporting'] or 'pending'}"
                )
                yield Entry(
                    "location-" + place["id"],
                    place["name"] or "Unnamed location",
                    text,
                    text,
                )

        return self._find(entries, query, film, shoot_date)

    def get_script(self, scene: str, film: str = "", shoot_date: str = ""):
        """Read the available script verbatim by scene number or description. Use get_schedule for scene assignments."""

        def entries(sheet):
            for event in sheet["schedule"]:
                if event["kind"] == "scene" and event_label(event):
                    script = event["script"] or "No script available for this scene."
                    yield Entry(
                        "event-" + event["id"],
                        event_label(event),
                        script,
                        event["description"],
                    )

        return self._find(entries, scene, film, shoot_date)

    def get_weather(self, location: str = "", film: str = "", shoot_date: str = ""):
        """Fetch the shoot day's Open-Meteo forecast for a listed venue by name or address. Leave location empty for the primary venue."""

        def candidates():
            for record in self._sheets(film, shoot_date):
                sheet = record.body
                if not location:
                    yield record, venue(sheet)
                    continue
                for place in sheet["locations"]:
                    if words(location) <= words(place["name"] + " " + place["address"]):
                        yield record, place

        choices = list(islice(candidates(), 2))
        if not choices:
            return "Venue not found. Check get_locations."
        if len(choices) > 1:
            return "Multiple locations or dates match. Use get_locations to clarify."
        record, place = choices[0]
        if not place:
            return "Primary location unavailable."
        text = forecast(place, record.body["shoot_date"])
        label = "Weather · " + (place["name"] or "Primary location")
        return self._cite(record, Entry("location-" + place["id"], label, text))
