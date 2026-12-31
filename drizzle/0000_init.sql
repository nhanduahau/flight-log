CREATE TABLE `aircraft_types` (
	`icao_type` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`manufacturer` text NOT NULL,
	`family` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `airports` (
	`iata` text PRIMARY KEY NOT NULL,
	`icao` text,
	`name` text NOT NULL,
	`city` text,
	`country_iso` text,
	`lat` real NOT NULL,
	`lon` real NOT NULL,
	`size` text NOT NULL,
	`tz` text NOT NULL,
	`name_search` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `airports_icao_idx` ON `airports` (`icao`);--> statement-breakpoint
CREATE INDEX `airports_name_search_idx` ON `airports` (`name_search`);--> statement-breakpoint
CREATE TABLE `flights` (
	`id` text PRIMARY KEY NOT NULL,
	`flight_number` text,
	`airline_name` text,
	`airline_iata` text,
	`airline_icao` text,
	`date` text NOT NULL,
	`origin_iata` text NOT NULL,
	`dest_iata` text NOT NULL,
	`dep_local` text,
	`arr_local` text,
	`duration_min` integer NOT NULL,
	`duration_source` text NOT NULL,
	`distance_km` real NOT NULL,
	`aircraft_icao_type` text,
	`aircraft_name` text,
	`registration` text,
	`seat` text,
	`seat_class` text,
	`note` text,
	`lookup_source` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`origin_iata`) REFERENCES `airports`(`iata`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`dest_iata`) REFERENCES `airports`(`iata`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "flights_diff_airports" CHECK("flights"."origin_iata" <> "flights"."dest_iata"),
	CONSTRAINT "flights_duration_range" CHECK("flights"."duration_min" BETWEEN 1 AND 1440)
);
--> statement-breakpoint
CREATE INDEX `flights_date_idx` ON `flights` (`date`);--> statement-breakpoint
CREATE INDEX `flights_fn_date_idx` ON `flights` (`flight_number`,`date`);--> statement-breakpoint
CREATE INDEX `flights_origin_idx` ON `flights` (`origin_iata`);--> statement-breakpoint
CREATE INDEX `flights_dest_idx` ON `flights` (`dest_iata`);--> statement-breakpoint
CREATE TABLE `lookup_cache` (
	`key` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`payload` text,
	`fetched_at` text NOT NULL,
	`expires_at` text
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
