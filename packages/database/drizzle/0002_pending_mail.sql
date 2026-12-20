DROP INDEX "mail_delivery";--> statement-breakpoint
CREATE INDEX "mail_pending" ON "mail" USING btree ("capture","attempts","created_at");