ALTER TABLE "subscription" ADD COLUMN "checkout_session_id" text;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_checkout_session_id_unique" UNIQUE("checkout_session_id");
--> statement-breakpoint
REVOKE INSERT, UPDATE, DELETE ON TABLE "platform_admin" FROM rsl_app;
GRANT SELECT ON TABLE "platform_admin" TO rsl_app;
