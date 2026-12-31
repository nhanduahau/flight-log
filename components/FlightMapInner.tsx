"use client";
// Leaflet part of FlightMap. Loaded only in the browser.
import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import L from "leaflet";
import { CircleMarker, MapContainer, Pane, Polyline, Tooltip, useMap } from "react-leaflet";
import { MAP_DOT_COLOR, MAP_LINE_COLOR, MAP_LINE_OPACITY } from "@/lib/rules/constants";
import { formatInt } from "@/lib/rules/format";
import type { MapDot, MapRoute } from "./FlightMap";
import WorldBaseLayer from "./WorldBaseLayer";
import MapLabels from "./MapLabels";
import styles from "./FlightMap.module.css";

/** Include the arcs, even when a route splits at the antimeridian. */
function Fit({ bounds }: { bounds: L.LatLngBounds }) {
  const map = useMap();
  useEffect(() => {
    const onZoom = () => {
      map.getContainer().dataset.zoom = String(map.getZoom());
    };
    const fit = () => {
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 8, animate: false });
      } else {
        const zoom = Math.min(2, Math.log2(map.getSize().x / 256));
        map.setView([20, 0], zoom, { animate: false });
      }
      onZoom();
    };
    map.on("zoomend", onZoom);
    map.on("resize", fit);
    fit();
    map.getContainer().dataset.ready = "1";
    return () => {
      map.off("zoomend", onZoom);
      map.off("resize", fit);
    };
  }, [map, bounds]);
  return null;
}

export default function FlightMapInner({ dots, routes }: { dots: MapDot[]; routes: MapRoute[] }) {
  const router = useRouter();
  const bounds = useMemo(() => {
    const box = L.latLngBounds([]);
    for (const d of dots) box.extend([d.lat, d.lon]);
    for (const r of routes) for (const segment of r.segments) for (const point of segment) box.extend(point);
    return box;
  }, [dots, routes]);

  return (
    <MapContainer
      center={[20, 0]}
      zoom={2}
      minZoom={0}
      maxZoom={9}
      zoomSnap={0.25}
      maxBounds={[
        [-85, -190],
        [85, 190],
      ]}
      maxBoundsViscosity={1}
      scrollWheelZoom
      attributionControl
      className={`h-full w-full ${styles.map}`}
    >
      <WorldBaseLayer />
      <Fit bounds={bounds} />
      <MapLabels dots={dots} routes={routes} />
      <Pane name="fl-routes" style={{ zIndex: 410 }}>
        {routes.map((r) =>
          r.segments.length ? (
            <Polyline
              key={r.key}
              positions={r.segments}
              className={`fl-route fl-route-${r.key}`}
              color={MAP_LINE_COLOR}
              opacity={MAP_LINE_OPACITY}
              weight={r.weight}
              pathOptions={{
                color: MAP_LINE_COLOR,
                opacity: MAP_LINE_OPACITY,
                weight: r.weight,
                className: `fl-route fl-route-${r.key}`,
              }}
              eventHandlers={{
                click: () => router.push(`/flights?route=${r.key}`),
                mouseover: (e) => (e.target as L.Polyline).setStyle({ opacity: 1 }),
                mouseout: (e) => (e.target as L.Polyline).setStyle({ opacity: MAP_LINE_OPACITY }),
              }}
            >
              <Tooltip className="fl-tooltip">{r.tooltip}</Tooltip>
            </Polyline>
          ) : null,
        )}
      </Pane>
      <Pane name="fl-dots" style={{ zIndex: 420 }}>
        {dots.map((d) => (
          <CircleMarker
            key={d.iata}
            center={[d.lat, d.lon]}
            radius={d.radius}
            className={`fl-dot fl-dot-${d.iata}`}
            pathOptions={{
              color: "#0b2034",
              fillColor: MAP_DOT_COLOR,
              fillOpacity: 1,
              weight: 2,
              className: `fl-dot fl-dot-${d.iata}`,
            }}
          >
            <Tooltip className="fl-tooltip">
              <b className="fl-code">{d.iata}</b>
              <br />
              {d.name}
              {d.city && (
                <>
                  <br />
                  <span style={{ color: "var(--color-muted)" }}>{d.city}</span>
                </>
              )}
              <br />
              {formatInt(d.visits)} lượt
            </Tooltip>
          </CircleMarker>
        ))}
      </Pane>
    </MapContainer>
  );
}
