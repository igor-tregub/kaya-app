CREATE TABLE `activities` (
	`id` text PRIMARY KEY NOT NULL,
	`family_id` text NOT NULL,
	`child_id` text NOT NULL,
	`client_id` text NOT NULL,
	`activity_type_id` text NOT NULL,
	`date` text NOT NULL,
	`points` integer NOT NULL,
	`details_json` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `activities_child_client_unique` ON `activities` (`child_id`,`client_id`);--> statement-breakpoint
CREATE INDEX `activities_child_date_idx` ON `activities` (`child_id`,"date" desc,"created_at" desc);--> statement-breakpoint
CREATE TABLE `activity_types` (
	`id` text PRIMARY KEY NOT NULL,
	`family_id` text NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`emoji` text NOT NULL,
	`points` integer,
	`sort` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `children` (
	`id` text PRIMARY KEY NOT NULL,
	`family_id` text NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`character_json` text NOT NULL,
	`tree_json` text NOT NULL,
	`spent_points` integer DEFAULT 0 NOT NULL,
	`last_daily_quiz_date` text
);
--> statement-breakpoint
CREATE TABLE `families` (
	`id` text PRIMARY KEY NOT NULL,
	`pin_hash` text,
	`pin_salt` text,
	`failed_pin_count` integer DEFAULT 0 NOT NULL,
	`locked_until` integer
);
--> statement-breakpoint
CREATE TABLE `father_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`family_id` text NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `goals` (
	`id` text PRIMARY KEY NOT NULL,
	`family_id` text NOT NULL,
	`child_id` text NOT NULL,
	`name` text NOT NULL,
	`cost` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `goals_child_unique` ON `goals` (`child_id`);--> statement-breakpoint
CREATE TABLE `route_types` (
	`id` text PRIMARY KEY NOT NULL,
	`family_id` text NOT NULL,
	`activity_type_id` text NOT NULL,
	`name` text NOT NULL,
	`points` integer NOT NULL,
	`per_routes` integer NOT NULL,
	`sort` integer NOT NULL,
	`archived` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `word_progress` (
	`family_id` text NOT NULL,
	`child_id` text NOT NULL,
	`word_id` text NOT NULL,
	`streak` integer DEFAULT 0 NOT NULL,
	`correct_count` integer DEFAULT 0 NOT NULL,
	`wrong_count` integer DEFAULT 0 NOT NULL,
	`mastered_at` integer,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`child_id`, `word_id`)
);
