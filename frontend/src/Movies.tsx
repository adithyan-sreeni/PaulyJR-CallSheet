import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Plus, X } from "lucide-react";
import { fresh } from "./data";
import { libraryFor, type Draft } from "./movieBook";

export function Movies({
  drafts,
  create,
}: {
  drafts: Draft[];
  create: (title: string, date: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const movies = new Map<string, Draft[]>();
  for (const d of drafts) {
    if (!movies.has(d.movie)) movies.set(d.movie, []);
    movies.get(d.movie)!.push(d);
  }
  return (
    <main className="movies">
      <div className="movie-heading">
        <h1>Movies</h1>
        <button className="dark" onClick={() => dialog.current?.showModal()}>
          <Plus /> New movie
        </button>
      </div>
      {!movies.size && <p>Create a movie to start your first call sheet.</p>}
      <div className="movie-list">
        {Array.from(movies, ([movie, days]) => {
          const sheets = days.map((d) => d.body);
          const { cast, locations } = libraryFor(sheets);
          const latest = sheets
            .map((s) => s.shoot_date)
            .sort()
            .at(-1);
          return (
            <Link to={"/movies/" + movie} key={movie} className="movie-card">
              <div className="movie-art" aria-hidden="true" />
              <div className="movie-details">
                <h2>{sheets[0].title || "Untitled shoot"}</h2>
                <p>
                  {days.length} call sheet{days.length !== 1 && "s"} ·{" "}
                  {cast.length} cast · {locations.length} location
                  {locations.length !== 1 && "s"}
                </p>
                {latest && (
                  <p>
                    <CalendarDays /> Latest shoot ·{" "}
                    {new Date(latest + "T12:00:00").toLocaleDateString(
                      "en-GB",
                      { day: "numeric", month: "short", year: "numeric" },
                    )}
                  </p>
                )}
              </div>
              <span className="movie-open">
                Open movie <ArrowRight />
              </span>
            </Link>
          );
        }).reverse()}
      </div>
      <dialog className="new-movie" ref={dialog} aria-labelledby="movie-label">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const values = new FormData(e.currentTarget);
            create(
              String(values.get("title")).trim(),
              String(values.get("date")),
            );
          }}
        >
          <header>
            <h2 id="movie-label">New movie</h2>
            <button
              type="button"
              aria-label="Cancel"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </header>
          <label className="field">
            <span>Movie title</span>
            <input
              name="title"
              autoFocus
              required
              maxLength={180}
              pattern=".*\S.*"
            />
          </label>
          <label className="field">
            <span>First shoot date</span>
            <input
              type="date"
              name="date"
              required
              defaultValue={fresh().shoot_date}
            />
          </label>
          <button className="dark">
            Create movie <ArrowRight />
          </button>
        </form>
      </dialog>
    </main>
  );
}
