import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, it, expect } from "vitest";
import { findUsTrips, mergeTrips } from "@/scripts/lookup-us";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "flight-us-"));
const file = path.join(tmp, "flights.csv");
const header = '"FlightDate","IATA_Code_Marketing_Airline","Flight_Number_Marketing_Airline","Origin","OriginCityName","Dest","CRSDepTime","CRSArrTime","CRSElapsedTime","Tail_Number","Cancelled","Diverted",';
const row = '2025-04-03,"UA","292","AUS","Austin, TX","SFO","1944","2142",238.00,"N17349",0.00,0.00,';
const zones: Record<string, string> = { AUS: "America/Chicago", SFO: "America/Los_Angeles" };
const query = () => findUsTrips(file, "ua 0292", "2025-04-03", (code) => zones[code]);
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe("BTS Marketing Carrier CSV", () => {
  it("reads a quoted row by marketing number, skips wrong dates, cancelled and diverted flights", async () => {
    fs.writeFileSync(file, [
      header, row,
      row.replace("2025-04-03", "2025-04-02"),
      row.replace('"292"', '"1292"'),
      row.replace("0.00,0.00", "1.00,0.00"),
      row.replace("0.00,0.00", "0.00,1.00"),
    ].join("\r\n"));
    const rows = await query();
    expect(rows).toMatchObject([{
      flight_number: "UA292", date: "2025-04-03", origin_iata: "AUS", dest_iata: "SFO",
      dep_time: "19:44", arr_time: "21:42", arr_day_offset: 0, airline_icao: "UAL", registration: "N17349",
    }]);
    const added = { ...rows[0], aircraft_icao_type: "B38M" };
    const existing = [{ ...rows[0], dep_time: "19:45" }, { ...rows[0], date: "2025-04-04" }];
    const result = mergeTrips(existing, [added, added]);
    expect(result).toEqual([{ ...added, dep_time: "19:45" }, existing[1]]);
    expect(mergeTrips(result, [{ ...added, registration: "N123" }])).toEqual(result);
  });

  it("computes arrival day with both zones and elapsed minutes, not clock comparison", async () => {
    fs.writeFileSync(file, [
      header,
      row.replace('"1944","2142",238', '"2245","0043",238'),
      row.replace('"1944","2142",238', '"1130","1110",100'),
      row.replace('"1944","2142",238', '"1944","2142",500'),
    ].join("\n"));
    const [overnight, westbound, inconsistent] = await query();
    expect(overnight.arr_day_offset).toBe(1);
    expect(westbound.arr_day_offset).toBe(0);
    expect(inconsistent.arr_time).toBeUndefined();
    expect(inconsistent.arr_day_offset).toBeUndefined();
  });

  it("rejects invalid input before using it as a filter", async () => {
    fs.writeFileSync(file, "bad,columns");
    await expect(query()).rejects.toThrow("thiếu cột");
    await expect(findUsTrips(file, "UA", "2025-01-01", () => undefined)).rejects.toThrow("IATA");
    await expect(findUsTrips(file, "UA292", "2025-02-30", () => undefined)).rejects.toThrow("YYYY-MM-DD");
  });
});
