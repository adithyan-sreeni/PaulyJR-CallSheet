from datetime import date
from typing import Annotated, ClassVar, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    HttpUrl,
    TypeAdapter,
    field_validator,
    model_validator,
)

Text = Annotated[str, Field(max_length=1000)]
Name = Annotated[str, Field(min_length=1, max_length=180)]
Time = Annotated[str, Field(pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")]
Key = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,80}$")]


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id: Key


class Contact(Record):
    name: Name
    role: Name
    phone: Text = ""


class Location(Record):
    name: str = Field(default="", max_length=180)
    address: Text = ""
    landmark: Text = ""
    reporting: Text = ""
    parking: Text = ""
    map_url: Text = ""
    parking_url: Text = ""
    lat: float | None = Field(None, ge=-90, le=90)
    lon: float | None = Field(None, ge=-180, le=180)
    contact_id: str = ""
    emergency_id: str = ""

    @field_validator("map_url", "parking_url")
    @classmethod
    def https_url(cls, value):
        if value and TypeAdapter(HttpUrl).validate_python(value).scheme != "https":
            raise ValueError("Use an HTTPS map link")
        return value


class Timed(Record):
    time: Time
    day_offset: Literal[0, 1] = 0


class Cast(Timed):
    name: Name
    character: Name
    phone: Text = ""
    email: Text = ""


EventKind = Literal["scene", "break", "meal", "move", "wrap", "makeup", "rehearsal"]


class Event(Timed):
    kind: EventKind
    description: Name
    location_id: str = ""
    number: Text = ""
    cast_ids: list[Key] = Field(default_factory=list, max_length=200)
    script: str = Field("", max_length=30000)
    share_script: bool = False


class Sheet(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    require_scene_numbers: ClassVar[bool] = True
    title: Name
    shoot_date: date
    general_call: Time
    primary_location_id: Key
    locations: list[Location] = Field(min_length=1, max_length=40)
    contacts: list[Contact] = Field(max_length=200)
    cast: list[Cast] = Field(max_length=200)
    schedule: list[Event] = Field(max_length=400)
    rain_note: Text = ""

    @model_validator(mode="after")
    def references(self):
        def ids(rows):
            values = {r.id for r in rows}
            if len(values) != len(rows):
                raise ValueError("Duplicate entry ID")
            return values

        places, contacts, actors = (
            ids(self.locations),
            ids(self.contacts),
            ids(self.cast),
        )
        ids(self.schedule)
        if self.primary_location_id not in places:
            raise ValueError("Choose a primary location")
        for place in self.locations:
            if {place.contact_id, place.emergency_id} - contacts - {""}:
                raise ValueError("Unknown contact")
            if (place.lat is None) != (place.lon is None):
                raise ValueError("Enter both coordinates")
        for event in self.schedule:
            if (
                self.require_scene_numbers
                and event.kind == "scene"
                and not event.number
            ):
                raise ValueError("A scene needs a scene number")
            if event.location_id not in places | {""} or set(event.cast_ids) - actors:
                raise ValueError("Unknown scene assignment")
        return self

    def public(self):
        data = self.model_dump(
            mode="json",
            include={
                "title",
                "shoot_date",
                "general_call",
                "primary_location_id",
                "contacts",
            },
        )
        data["locations"] = [
            p.model_dump(
                include={
                    "id",
                    "name",
                    "address",
                    "landmark",
                    "reporting",
                    "map_url",
                    "lat",
                    "lon",
                }
            )
            for p in self.locations
        ]
        data["cast"] = [
            c.model_dump(include={"id", "name", "character", "time", "day_offset"})
            for c in self.cast
        ]
        data["schedule"] = [
            e.model_dump(
                include={
                    "id",
                    "time",
                    "day_offset",
                    "kind",
                    "description",
                    "location_id",
                    "number",
                    "cast_ids",
                    "share_script",
                }
            )
            | {"script": e.script if e.share_script else ""}
            for e in self.schedule
        ]
        return data


class DraftCast(Cast):
    name: Name | Literal[""]
    character: Name | Literal[""]
    time: Time | Literal[""]


class DraftContact(Contact):
    name: Name | Literal[""]
    role: Name | Literal[""]


class DraftEvent(Event):
    description: Name | Literal[""]
    time: Time | Literal[""]


class DraftSheet(Sheet):
    """Allow incomplete form fields, but keep ID, reference and size checks."""

    require_scene_numbers = False
    shoot_date: date | Literal[""]
    general_call: Time | Literal[""]
    contacts: list[DraftContact] = Field(max_length=200)
    cast: list[DraftCast] = Field(max_length=200)
    schedule: list[DraftEvent] = Field(max_length=400)
