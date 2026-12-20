-- Empty installations use the Kit snapshot. The legacy bridge upgrades existing
-- installations through 004 before entering this transaction.
DO $orion$
BEGIN
IF to_regclass('users') IS NULL THEN
CREATE TYPE "task_status" AS ENUM('todo', 'in-progress', 'completed', 'cancelled');
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"accountId" text NOT NULL,
	"providerId" text NOT NULL,
	"password" text,
	"accessToken" text,
	"refreshToken" text,
	"idToken" text,
	"accessTokenExpiresAt" timestamp with time zone,
	"refreshTokenExpiresAt" timestamp with time zone,
	"scope" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "account_providerId_accountId_key" UNIQUE("providerId","accountId")
);

CREATE TABLE "billing" (
	"user_id" text PRIMARY KEY NOT NULL,
	"plan" text DEFAULT 'free' NOT NULL,
	"customer_id" text,
	"subscription_id" text,
	"status" text,
	"price_id" text,
	"period_end" timestamp with time zone,
	"cancel_at_end" boolean DEFAULT false NOT NULL,
	"checkout_url" text,
	"checkout_until" timestamp with time zone,
	"customer_verified" boolean DEFAULT false NOT NULL,
	CONSTRAINT "billing_customer_id_key" UNIQUE("customer_id"),
	CONSTRAINT "billing_subscription_id_key" UNIQUE("subscription_id"),
	CONSTRAINT "billing_plan_check" CHECK ("billing"."plan" in ('free','pro','enterprise'))
);

CREATE TABLE "mail" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recipient" text NOT NULL,
	"subject" text NOT NULL,
	"link" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"retry_at" timestamp with time zone DEFAULT now() NOT NULL,
	"capture" boolean NOT NULL,
	CONSTRAINT "mail_link_key" UNIQUE("link")
);

CREATE TABLE "user_preferences" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "user_preferences_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" varchar(255) NOT NULL,
	"theme" varchar(50) DEFAULT 'system',
	"language" varchar(10) DEFAULT 'en',
	"timezone" varchar(100),
	"default_task_status" varchar(50) DEFAULT 'todo',
	"email_notifications" varchar(50) DEFAULT 'enabled',
	"task_reminders" varchar(50) DEFAULT 'enabled',
	"weekly_digest" varchar(50) DEFAULT 'disabled',
	"push_notifications" varchar(50) DEFAULT 'disabled',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_preferences_user_id_key" UNIQUE("user_id")
);

CREATE TABLE "requests" (
	"bucket" text PRIMARY KEY NOT NULL,
	"hits" integer NOT NULL,
	"until_at" timestamp with time zone NOT NULL
);

CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"userId" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL,
	CONSTRAINT "session_token_key" UNIQUE("token")
);

CREATE TABLE "stripe_events" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "tasks" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "tasks_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" varchar(255) NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text,
	"status" "task_status" DEFAULT 'todo' NOT NULL,
	"due_date" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "users" (
	"id" varchar(255) PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" varchar(255),
	"welcome_mail_sent" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_key" UNIQUE("email")
);

CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);

ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "billing" ADD CONSTRAINT "billing_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "account_user" ON "account" USING btree ("userId");
CREATE INDEX "session_owner_idx" ON "session" USING btree ("userId");
CREATE INDEX "tasks_owner_time" ON "tasks" USING btree ("user_id","created_at" DESC NULLS FIRST,"id" DESC NULLS FIRST);
CREATE INDEX "tasks_owner_status_time" ON "tasks" USING btree ("user_id","status","created_at" DESC NULLS FIRST,"id" DESC NULLS FIRST);
CREATE INDEX "verification_lookup" ON "verification" USING btree ("identifier");
ELSIF NOT EXISTS (SELECT 1 FROM orion_versions WHERE file = '004_customer_ownership.sql') THEN
  RAISE EXCEPTION 'Run pnpm db:migrate to upgrade the existing Orion database';
END IF;
END
$orion$;
