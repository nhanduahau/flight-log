"use client";
// Natural Earth 1:50m. This module is already lazy-loaded with FlightMapInner.
import { GeoJSON, Pane } from "react-leaflet";
import { feature, mesh } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { FeatureCollection, MultiLineString } from "geojson";
import atlas from "world-atlas/countries-50m.json";
import states from "@/data/map/states.json";
import { unwrapRing } from "@/lib/rules/geo";

function unwrapLand(fc: FeatureCollection): FeatureCollection {
  return {
    ...fc,
    features: fc.features.map((f) => {
      const g = f.geometry;
      if (g.type === "Polygon") return { ...f, geometry: { ...g, coordinates: g.coordinates.map(unwrapRing) } };
      if (g.type === "MultiPolygon")
        return { ...f, geometry: { ...g, coordinates: g.coordinates.map((poly) => poly.map(unwrapRing)) } };
      return f;
    }),
  };
}

const topo = atlas as unknown as Topology<{ countries: GeometryCollection; land: GeometryCollection }>;
const land = unwrapLand(feature(topo, topo.objects.land) as unknown as FeatureCollection);
const borders = mesh(topo, topo.objects.countries, (a, b) => a !== b);
const subdivisions: MultiLineString = { type: "MultiLineString", coordinates: states };

export default function WorldBaseLayer() {
  return (
    <Pane name="fl-base" style={{ zIndex: 150, pointerEvents: "none" }}>
      <GeoJSON
        data={land}
        attribution='<a href="https://www.naturalearthdata.com/">Natural Earth</a>'
        interactive={false}
        style={{ fillColor: "#213951", fillOpacity: 1, stroke: false }}
      />
      <GeoJSON data={subdivisions} interactive={false} style={{ color: "#4d6b84", weight: 0.8, opacity: 0.85 }} />
      <GeoJSON data={borders} interactive={false} style={{ color: "#648198", weight: 0.85, opacity: 0.8 }} />
    </Pane>
  );
}
