CREATE INDEX "mail_delivery" ON "mail" USING btree ("capture","retry_at");--> statement-breakpoint
CREATE INDEX "mail_expiry" ON "mail" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "requests_expiry" ON "requests" USING btree ("until_at");--> statement-breakpoint
CREATE INDEX "session_expiry" ON "session" USING btree ("expiresAt");--> statement-breakpoint
CREATE INDEX "verification_expiry" ON "verification" USING btree ("expiresAt");