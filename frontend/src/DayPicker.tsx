import { useRef } from "react";
import { CalendarDays, Check, ChevronDown, X } from "lucide-react";
import { clock } from "./data";
import type { Draft } from "./movieBook";

function dateLabel(date: string) {
  return date
    ? new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Date pending";
}

export function DayPicker({
  days,
  active,
  disabled,
  select,
}: {
  days: Draft[];
  active: Draft;
  disabled: boolean;
  select: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const date = active.body.shoot_date;
  const sorted = days
    .slice()
    .sort((a, b) => a.body.shoot_date.localeCompare(b.body.shoot_date));
  return (
    <>
      <button
        className="day-picker"
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          dialog.current
            ?.querySelector<HTMLButtonElement>('[aria-current="date"]')
            ?.focus();
        }}
      >
        <CalendarDays />
        {date ? `Call sheet for ${dateLabel(date)}` : "Choose shoot date"}
        <ChevronDown />
      </button>
      <dialog ref={dialog} className="day-dialog" aria-labelledby="day-title">
        <header>
          <div>
            <h2 id="day-title">Choose shoot date</h2>
            <p>{active.body.title}</p>
          </div>
          <button
            aria-label="Close date picker"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </header>
        <div className="day-options">
          {sorted.map(({ body, localId }, i) => {
            const venue = body.locations.find(
              (p) => p.id === body.primary_location_id,
            )?.name;
            const current = active.localId === localId;
            return (
              <button
                key={localId}
                aria-current={current ? "date" : undefined}
                onClick={() => {
                  dialog.current?.close();
                  select(localId);
                }}
              >
                <span className="day-index">Day {i + 1}</span>
                <span>
                  <b>{dateLabel(body.shoot_date)}</b>
                  <small>
                    {[
                      body.general_call && clock(body.general_call) + " call",
                      venue || "Location pending",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
                {current && <Check />}
              </button>
            );
          })}
        </div>
      </dialog>
    </>
  );
}
