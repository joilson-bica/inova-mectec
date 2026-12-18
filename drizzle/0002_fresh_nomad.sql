CREATE TABLE `challenges` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`created` integer NOT NULL,
	`issued` integer NOT NULL,
	`attempts` integer NOT NULL,
	`state` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `mailer` (
	`id` integer PRIMARY KEY NOT NULL,
	`digest` text NOT NULL,
	`last` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`expires` integer NOT NULL
);
