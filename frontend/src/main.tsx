import { useState, useEffect, type Dispatch, type SetStateAction } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  useNavigate,
  useParams,
  Link,
  Navigate,
} from "react-router-dom";
import {
  Film,
  Plus,
  Save,
  Printer,
  Share2,
  Pencil,
  Trash2,
  RefreshCw,
  Check,
  ChevronLeft,
} from "lucide-react";
import logo from "../../assets/brand/originals/pauly-jr-pictures-logo-youtube.jpg";
import { api, basics, dayLabel, type Sheet } from "./data";
import { Editor, type Tab } from "./Editor";
import { Assistant } from "./Assistant";
import { SheetView } from "./SheetView";
import { Movies } from "./Movies";
import { load, newDraft, nextDay, type Book, type Draft } from "./movieBook";
import "@fontsource/noto-sans-malayalam/400.css";
import "./style.css";

function Header() {
  return (
    <header className="mast">
      <div>
        <img src={logo} alt="Pauly Jr. Pictures logo" />
        <b>Pauly Jr. Pictures</b>
        <i />
        <span>Production desk</span>
      </div>
      <Film size={21} />
    </header>
  );
}

function Shared() {
  const { slug } = useParams();
  const [record, set] = useState<{
      body: Sheet;
      sheet_version: number;
      published_at: string;
    }>(),
    [err, error] = useState("");
  useEffect(() => {
    let live = true;
    api("/shares/" + slug)
      .then((r) => live && set(r))
      .catch((e) => live && error(e.message));
    return () => {
      live = false;
    };
  }, [slug]);
  return (
    <>
      <Header />
      <main>
        <div className="tools">
          <b>Published call sheet {record && "· v" + record.sheet_version}</b>
          <button onClick={() => print()}>
            <Printer />
            Print / PDF
          </button>
        </div>
        {err ? (
          <p role="alert">{err}</p>
        ) : record ? (
          <>
            <small>
              Published{" "}
              {new Date(record.published_at).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              })}{" "}
              IST
            </small>
            <SheetView s={record.body} shared />
            <Assistant key={slug} sheet={record.body} share={slug} />
          </>
        ) : (
          <p>Opening call sheet…</p>
        )}
      </main>
    </>
  );
}

function Workspace() {
  const { movieId } = useParams();
  const navigate = useNavigate();
  const [book, setBook] = useState<Book>(load),
    [disk, setDisk] = useState(true);
  useEffect(() => {
    try {
      localStorage.setItem("pjr-sheets-v1", JSON.stringify(book));
      setDisk(true);
    } catch {
      setDisk(false);
    }
  }, [book]);
  if (!movieId)
    return (
      <>
        <Header />
        {!disk && (
          <p role="alert">
            Browser storage is unavailable. Changes may be lost on refresh.
          </p>
        )}
        <Movies
          drafts={book.drafts}
          create={(title, date) => {
            const d = newDraft(title, date);
            setBook({ active: d.localId, drafts: [...book.drafts, d] });
            navigate("/movies/" + d.movie);
          }}
        />
      </>
    );
  return (
    <MovieWorkspace
      key={movieId}
      movieId={movieId}
      book={book}
      setBook={setBook}
      disk={disk}
    />
  );
}

function MovieWorkspace({
  movieId,
  book,
  setBook,
  disk,
}: {
  movieId: string;
  book: Book;
  setBook: Dispatch<SetStateAction<Book>>;
  disk: boolean;
}) {
  const [tab, edit] = useState<Tab | null>(null),
    [preview, showPreview] = useState(false),
    [busy, working] = useState(false),
    [msg, status] = useState("");
  const days = book.drafts.filter((d) => d.movie === movieId);
  const d =
    days.find((x) => x.localId === book.active) ?? days[days.length - 1];
  if (!d) return <Navigate to="/" replace />;
  const s = d.body;
  const anchor = days.find((x) => x.id && x.edit_key);
  const dirty = d.saved !== JSON.stringify(s);
  function patch(changes: Partial<Draft>) {
    setBook((b) => ({
      ...b,
      drafts: b.drafts.map((x) =>
        x.localId === d.localId ? { ...x, ...changes } : x,
      ),
    }));
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    working(true);
    status("");
    try {
      await fn();
    } catch (e) {
      status(e instanceof Error ? e.message : "Action failed. Try again.");
    } finally {
      working(false);
    }
  }
  async function save() {
    const valid = basics.safeParse(s);
    if (!valid.success) throw Error(valid.error.issues[0].message);
    if (!s.locations.every((p) => p.name.trim()))
      throw Error("Enter a name for each location.");
    if (!dirty && d.id) return d;
    const path = anchor ? "/sheets?from_sheet=" + anchor.id : "/sheets";
    const r = d.id
      ? await api(
          "/sheets/" + d.id,
          "PUT",
          { version: d.version, body: s },
          d.edit_key,
        )
      : await api(path, "POST", s, anchor?.edit_key);
    const next = { ...d, ...r, saved: JSON.stringify(s), share: undefined };
    patch(next);
    return next;
  }
  async function publish() {
    const saved = await save();
    const r = await api(
      "/sheets/" + saved.id + "/shares",
      "POST",
      { version: saved.version },
      saved.edit_key,
    );
    patch({ share: window.location.origin + "/s/" + r.share_id });
    status("Read-only link ready.");
  }
  async function remove() {
    if (
      !confirm(
        days.length === 1
          ? "Delete this movie’s last sheet and its published links? This will also remove the movie."
          : "Delete this sheet and all its published links?",
      )
    )
      return;
    if (d.id) await api("/sheets/" + d.id, "DELETE", undefined, d.edit_key);
    const next = days.filter((x) => x !== d).at(-1);
    setBook((b) => ({
      drafts: b.drafts.filter((v) => v.localId !== d.localId),
      active: next?.localId || "",
    }));
    status("Sheet deleted.");
  }
  const message = encodeURIComponent(
    s.title + " · " + s.shoot_date + "\n" + (d.share || ""),
  );
  return (
    <>
      <Header />
      <main>
        <div className="tools noprint">
          <div className="library">
            <Link to="/" className="movies-back">
              <ChevronLeft /> Movies
            </Link>
            <select
              disabled={busy || preview}
              aria-label="Reopen sheet"
              value={d.localId}
              onChange={(e) => {
                setBook({ ...book, active: e.target.value });
                status("");
              }}
            >
              {days.map((x, i) => (
                <option key={x.localId} value={x.localId}>
                  {i + 1} ·{" "}
                  {x.body.shoot_date
                    ? dayLabel(x.body.shoot_date)
                    : "Date pending"}
                </option>
              ))}
            </select>
          </div>
          <div className="buttons">
            {!preview && (
              <button
                disabled={busy}
                onClick={() => {
                  const x = newDraft(s.title, nextDay(days), d.movie);
                  setBook({ active: x.localId, drafts: [...book.drafts, x] });
                  edit("Locations");
                  status("");
                }}
              >
                <Plus />
                New sheet
              </button>
            )}
            <button onClick={() => print()}>
              <Printer />
              Print / PDF
            </button>
          </div>
        </div>
        <div className="titlebar">
          <div className="crumb">
            <span className="dot" />
            {preview ? "Public preview" : "Call sheet"} <span>/</span>{" "}
            {d.version ? "Version " + d.version : "Draft"}
          </div>
          <div className="buttons noprint">
            {!preview ? (
              <>
                <button disabled={busy} onClick={() => edit("Locations")}>
                  <Pencil />
                  Edit sheet
                </button>
                <button
                  className="dark"
                  disabled={busy}
                  onClick={() => {
                    showPreview(true);
                    status("");
                  }}
                >
                  <Share2 />
                  Share sheet
                </button>
              </>
            ) : (
              <button
                disabled={busy}
                onClick={() => {
                  showPreview(false);
                  status("");
                }}
              >
                <ChevronLeft />
                Back to editor
              </button>
            )}
          </div>
        </div>
        {preview && (
          <section className="publish noprint">
            <b>Publish this view</b>
            <p>
              Anyone with the link can open this version. Cast phone numbers,
              emails and unselected scripts stay private.
            </p>
            {!d.share || dirty ? (
              <button
                className="dark"
                disabled={busy}
                onClick={() => run(publish)}
              >
                Create share link
              </button>
            ) : (
              <div className="sharebox">
                <input
                  readOnly
                  aria-label="Share link"
                  value={d.share}
                  onFocus={(e) => e.target.select()}
                />
                <button
                  onClick={() =>
                    run(async () => {
                      await navigator.clipboard.writeText(d.share!);
                      status("Link copied.");
                    })
                  }
                >
                  Copy link
                </button>
                <a
                  href={"https://wa.me/?text=" + message}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp
                </a>
                <a
                  href={
                    "mailto:?subject=" +
                    encodeURIComponent(s.title) +
                    "&body=" +
                    message
                  }
                >
                  Email
                </a>
              </div>
            )}
          </section>
        )}
        {msg && (
          <p className="notice noprint" role="status">
            {msg}
          </p>
        )}
        {busy && <p role="status">Saving…</p>}
        {!disk && (
          <p role="alert">
            Browser storage is full or unavailable. Save to the server before
            closing.
          </p>
        )}
        <SheetView key={d.localId} s={s} edit={preview ? undefined : edit} />
        {!preview && (
          <div className="storage noprint">
            <small>
              <Check size={14} />
              {disk ? "Saved on this device" : "Local save unavailable"} ·{" "}
              {dirty ? "Server save pending" : "Server copy saved"}
            </small>
            <div className="buttons">
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await save();
                    status("Sheet saved to server.");
                  })
                }
              >
                <Save />
                Save
              </button>
              {d.id && (
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      if (
                        dirty &&
                        !confirm(
                          "Replace local edits with the saved server copy?",
                        )
                      )
                        return;
                      const r = await api(
                        "/sheets/" + d.id,
                        "GET",
                        undefined,
                        d.edit_key,
                      );
                      patch({
                        body: r.body,
                        saved: JSON.stringify(r.body),
                        version: r.version,
                        share: undefined,
                      });
                      status("Server copy opened.");
                    })
                  }
                >
                  <RefreshCw />
                  Reopen saved
                </button>
              )}
              <button
                aria-label="Delete sheet"
                disabled={busy}
                onClick={() => run(remove)}
              >
                <Trash2 />
              </button>
            </div>
          </div>
        )}
        <div hidden={preview || !!tab}>
          <Assistant key={d.localId} sheet={s} savedId={d.id} anchor={anchor} />
        </div>
      </main>
      {tab && (
        <div className="overlay">
          <Editor
            s={s}
            initial={tab}
            anchor={anchor}
            siblings={days.filter((x) => x !== d)}
            savedId={d.id}
            set={(body) => {
              patch({ body });
              status("");
            }}
            close={() => edit(null)}
          />
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Workspace />} />
      <Route path="/movies/:movieId" element={<Workspace />} />
      <Route path="/s/:slug" element={<Shared />} />
      <Route
        path="*"
        element={
          <main>
            Page unavailable. <a href="/">Open your call sheets</a>
          </main>
        }
      />
    </Routes>
  </BrowserRouter>,
);
