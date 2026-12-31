// Optional maintainer task: node scripts/map-data.mjs
// Natural Earth 1:50m, public domain. Keep only the geometry and names used by
// the bundled map. Normal setup and browsing require no access to GitHub.
import { mkdir, writeFile } from "node:fs/promises";

const source = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson";
async function features(dataset) {
  const response = await fetch(`${source}/ne_50m_${dataset}.geojson`);
  if (!response.ok) throw new Error(`${dataset}: HTTP ${response.status}`);
  return (await response.json()).features;
}

const [states, countries, regions, cities] = await Promise.all(
  ["admin_1_states_provinces_lines", "admin_0_countries", "admin_1_states_provinces", "populated_places"].map(features),
);
const round = (n) => Math.round(n * 1000) / 1000;
const lines = states
  .flatMap(({ geometry: g }) => (g.type === "LineString" ? [g.coordinates] : g.coordinates))
  .map((line) => line.map((point) => point.map(round)));
const names = countries.map(({ properties: p }) => [
  p.MIN_LABEL,
  round(p.LABEL_Y),
  round(p.LABEL_X),
  p.NAME_VI || p.NAME,
]);
const provinces = regions.map(({ properties: p }) => [
  Math.max(4.5, p.min_label),
  round(p.latitude),
  round(p.longitude),
  p.name_vi || p.name,
]);
const places = cities.map(
  ({
    properties: p,
    geometry: {
      coordinates: [lon, lat],
    },
  }) => [4 + p.SCALERANK / 2, round(lat), round(lon), p.NAME_VI || p.NAME],
);

await mkdir("data/map", { recursive: true });
for (const [name, rows] of Object.entries({ states: lines, countries: names, regions: provinces, cities: places })) {
  if (rows !== lines) rows.sort((a, b) => a[0] - b[0]);
  const body = rows.map((row) => JSON.stringify(row)).join(",\n");
  await writeFile(`data/map/${name}.json`, `[\n${body}\n]\n`);
}
