ALTER TABLE "properties" ADD COLUMN "house_rules_config" jsonb;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "host_interaction" text;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "property_type" text DEFAULT 'cottage' NOT NULL;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "rent_whole_property" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "units" ADD COLUMN "extra_guest_threshold" integer;--> statement-breakpoint
ALTER TABLE "units" ADD COLUMN "extra_guest_fee" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "units" ADD COLUMN "pet_fee" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "units" ADD COLUMN "max_pets" integer;