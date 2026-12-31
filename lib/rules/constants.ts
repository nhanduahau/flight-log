// SRS Phụ lục C.1. Declared once; every other module imports from here.
export const EARTH_RADIUS_KM = 6371.0088; // BR-06
export const EARTH_CIRCUMFERENCE_KM = 40075; // equator, BR-12
export const EARTH_MOON_KM = 384400; // mean distance, BR-12
export const KM_PER_MILE = 1.609344; // BR-12
export const EST_SPEED_KMH = 800; // BR-07
export const EST_OVERHEAD_MIN = 30; // BR-07
export const MIN_DURATION = 1;
export const MAX_DURATION = 1440;
export const LOOKUP_TIMEOUT_MS = 8000; // SR-F-09
export const NOT_FOUND_TTL_HOURS = 24; // BR-05
export const MAX_LEGS = 5; // SR-F-11
export const PAGE_SIZE = 50; // BR-11
export const SEARCH_LIMIT = 8; // SR-F-23, SR-F-24
export const DEBOUNCE_MS = 250; // BR-11
export const GC_POINTS = 64; // §4.7.4
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024; // SR-F-46
export const IMPORT_MAX_ROWS = 10000; // SR-F-46
export const MAX_BODY_BYTES = 6 * 1024 * 1024; // SR-NF-08
export const MIN_DATE = "1950-01-01"; // BR-01
export const SETUP_VERSION = "1";
export const AIRPORTS_CSV_URL_DEFAULT =
  "https://davidmegginson.github.io/ourairports-data/airports.csv";
// Same file, served by GitHub. Used when the default host is not reachable.
export const AIRPORTS_CSV_URL_MIRROR =
  "https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv";
export const AIRPORTS_DOWNLOAD_TIMEOUT_MS = 60000;

// BR-10
export const MAP_LINE_COLOR = "#F5B841";
export const MAP_LINE_OPACITY = 0.7;
export const MAP_DOT_COLOR = "#4CC9F0";
