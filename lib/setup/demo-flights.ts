// SRS §5.1 Bảng 30: demo flights F1..F8 (`npm run seed:demo`). Test data, not real schedules.
import type { FlightInput } from "../types";

export const DEMO_FLIGHTS: (FlightInput & { ref: string })[] = [
  { ref: "F1", flight_number: "VN253", airline_name: "Vietnam Airlines", airline_iata: "VN", airline_icao: "HVN", date: "2026-03-14", origin_iata: "SGN", dest_iata: "HAN", dep_time: "06:00", arr_time: "08:05", arr_day_offset: 0, aircraft_icao_type: "A321", lookup_source: "aerodatabox" },
  { ref: "F2", flight_number: "VJ122", airline_name: "Vietjet", airline_iata: "VJ", airline_icao: "VJC", date: "2026-03-16", origin_iata: "HAN", dest_iata: "SGN", dep_time: "21:10", arr_time: "23:20", arr_day_offset: 0, aircraft_icao_type: "A320", lookup_source: "aerodatabox" },
  { ref: "F3", flight_number: "VN124", airline_name: "Vietnam Airlines", airline_iata: "VN", airline_icao: "HVN", date: "2025-12-20", origin_iata: "SGN", dest_iata: "DAD", dep_time: "07:00", arr_time: "08:20", arr_day_offset: 0, aircraft_icao_type: "A321", lookup_source: "aerodatabox" },
  { ref: "F4", flight_number: "VN300", airline_name: "Vietnam Airlines", airline_iata: "VN", airline_icao: "HVN", date: "2025-07-01", origin_iata: "SGN", dest_iata: "NRT", dep_time: "00:05", arr_time: "07:35", arr_day_offset: 0, aircraft_icao_type: "B789", lookup_source: "aerodatabox" },
  { ref: "F5", flight_number: "UA1234", airline_name: "United", airline_iata: "UA", airline_icao: "UAL", date: "2025-05-10", origin_iata: "AUS", dest_iata: "SFO", dep_time: "07:00", arr_time: "09:00", arr_day_offset: 0, aircraft_icao_type: "B738", lookup_source: "aerodatabox" },
  { ref: "F6", flight_number: "VN98", airline_name: "Vietnam Airlines", airline_iata: "VN", airline_icao: "HVN", date: "2025-09-02", origin_iata: "SGN", dest_iata: "SFO", dep_time: "23:30", arr_time: "23:25", arr_day_offset: 0, aircraft_icao_type: "A359", lookup_source: "aerodatabox" },
  { ref: "F7", flight_number: null, airline_name: null, date: "2024-08-15", origin_iata: "AUS", dest_iata: "DFW", lookup_source: "manual" },
  { ref: "F8", flight_number: "VN408", airline_name: "Vietnam Airlines", airline_iata: "VN", airline_icao: "HVN", date: "2024-02-10", origin_iata: "SGN", dest_iata: "ICN", dep_time: "23:50", arr_time: "07:00", arr_day_offset: 1, aircraft_icao_type: "B789", lookup_source: "aerodatabox" },
];
