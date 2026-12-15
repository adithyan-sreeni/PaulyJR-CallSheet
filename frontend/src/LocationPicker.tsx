import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { maps, type Place } from "./data";

const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
let authFailed = false;
if (key) {
  // Maps reports key authorization failures through a global callback after loading.
  Object.assign(window, { gm_authFailure() {
    authFailed = true;
    window.dispatchEvent(new Event("pjr-maps-auth-failure"));
  } });
  setOptions({ key, v: "weekly", region: "IN" });
}
const kochi = { lat: 9.97, lng: 76.27 };
type Selection = Pick<Place, "name" | "address" | "map_url" | "lat" | "lon">;

export function LocationPicker({
  place,
  onPick,
}: {
  place: Place;
  onPick: (selection: Selection) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef({ place, onPick });
  const pin = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [message, setMessage] = useState("");
  // Google dispatches events outside React. Use the current draft when a lookup finishes.
  useLayoutEffect(() => {
    live.current = { place, onPick };
  });
  useEffect(() => {
    if (pin.current && (place.lat == null || place.lon == null))
      pin.current.position = null;
  }, [place.lat, place.lon]);

  useEffect(() => {
    const container = host.current;
    if (!key || !container) return;
    let active = true;
    let selection = 0;
    let listener: google.maps.MapsEventListener | undefined;
    const failed =
      "Map search is unavailable. Enter the location details manually.";
    async function mount(container: HTMLDivElement) {
      const [
        { Map },
        { PlaceAutocompleteElement, Place: GooglePlace },
        { AdvancedMarkerElement },
      ] = await Promise.all([
        importLibrary("maps"),
        importLibrary("places"),
        importLibrary("marker"),
      ]);
      if (!active || authFailed) return;
      const p = live.current.place;
      const position =
        p.lat != null && p.lon != null ? { lat: p.lat, lng: p.lon } : null;
      const search = new PlaceAutocompleteElement({
        locationBias: { center: position || kochi, radius: 50000 },
      });
      search.placeholder = "Search Google Maps";
      search.setAttribute("aria-label", "Search Google Maps");
      const canvas = document.createElement("div");
      canvas.className = "location-map";
      container.replaceChildren(search, canvas);
      const map = new Map(canvas, {
        center: position || kochi,
        zoom: position ? 16 : 11,
        mapId: "DEMO_MAP_ID",
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
      });
      const marker = new AdvancedMarkerElement({ map, position });
      pin.current = marker;

      async function choose(result: google.maps.places.Place) {
        const request = ++selection;
        try {
          await result.fetchFields({
            fields: [
              "displayName",
              "formattedAddress",
              "location",
              "googleMapsURI",
            ],
          });
          if (!active || request !== selection) return;
          if (!result.location) throw Error();
          const { lat, lng } = result.location.toJSON();
          marker.position = result.location;
          map.setCenter(result.location);
          map.setZoom(16);
          live.current.onPick({
            name:
              result.displayName ||
              result.formattedAddress ||
              "Pinned location",
            address: result.formattedAddress || "",
            lat,
            lon: lng,
            map_url: result.googleMapsURI || maps("", lat + "," + lng),
          });
          setMessage("");
        } catch {
          if (active && request === selection) setMessage(failed);
        }
      }
      search.addEventListener("gmp-select", (event) => {
        void choose(
          (
            event as google.maps.places.PlacePredictionSelectEvent
          ).placePrediction.toPlace(),
        );
      });
      search.addEventListener("gmp-error", () => {
        if (active) setMessage(failed);
      });
      listener = map.addListener(
        "click",
        (event: google.maps.IconMouseEvent) => {
          if (event.placeId) {
            event.stop();
            void choose(new GooglePlace({ id: event.placeId }));
          } else if (event.latLng) {
            ++selection;
            const { lat, lng } = event.latLng.toJSON();
            marker.position = event.latLng;
            live.current.onPick({
              name: "Pinned location",
              address: "",
              lat,
              lon: lng,
              map_url: maps("", lat + "," + lng),
            });
            setMessage(
              "Pin selected. Enter the location name and address above.",
            );
          }
        },
      );
    }
    function showAuthFailure() {
      container?.replaceChildren();
      setMessage("Google Maps could not authorize this key. You can still enter the address above.");
    }
    if (authFailed) { showAuthFailure(); return; }
    window.addEventListener("pjr-maps-auth-failure", showAuthFailure);
    mount(container).catch(() => {
      if (active) setMessage(failed);
    });
    return () => {
      active = false;
      window.removeEventListener("pjr-maps-auth-failure", showAuthFailure);
      listener?.remove();
      if (pin.current) pin.current.map = null;
      pin.current = null;
      container.replaceChildren();
    };
  }, []);
  return (
    <div className="location-picker">
      <div ref={host} />
      {!key && (
        <div className="field">
          <input
            type="search"
            aria-label="Search Google Maps"
            placeholder="Search Google Maps"
            disabled
          />
          <small>
            Search will be available when the Maps key is configured. You can
            enter the address above.
          </small>
        </div>
      )}
      {(place.lat != null || place.map_url) && (
        <button
          type="button"
          onClick={() => {
            onPick({
              name: place.name,
              address: place.address,
              map_url: "",
              lat: null,
              lon: null,
            });
            setMessage("");
          }}
        >
          Remove map pin
        </button>
      )}
      {message && <small role="status">{message}</small>}
    </div>
  );
}
