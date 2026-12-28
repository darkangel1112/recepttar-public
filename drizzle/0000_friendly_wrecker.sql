CREATE TABLE `recipes` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`category` text NOT NULL,
	`prep_time` integer NOT NULL,
	`servings` integer NOT NULL,
	`image` text DEFAULT '' NOT NULL,
	`ingredients` text NOT NULL,
	`steps` text NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`source` text DEFAULT '' NOT NULL,
	`favorite` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL
);
