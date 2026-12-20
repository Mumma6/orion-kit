import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { statuses } from "@workspace/contracts/tasks";

export const taskStatus = pgEnum("task_status", statuses);

// Legacy rows use timestamp without time zone in UTC. New instants are timestamptz.
const instant = (name: string) => timestamp(name, { withTimezone: true });
const legacyDates = () => ({
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: varchar({ length: 255 }).primaryKey(),
  name: varchar({ length: 255 }).notNull(),
  email: varchar({ length: 255 }).notNull().unique("users_email_key"),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: varchar({ length: 255 }),
  welcomeMailSent: boolean("welcome_mail_sent").default(false),
  ...legacyDates(),
});

export const preferences = pgTable(
  "user_preferences",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    userId: varchar("user_id", { length: 255 }).notNull().unique("user_preferences_user_id_key"),
    theme: varchar({ length: 50 }).default("system"),
    language: varchar({ length: 10 }).default("en"),
    timezone: varchar({ length: 100 }),
    defaultTaskStatus: varchar("default_task_status", { length: 50 }).default("todo"),
    emailNotifications: varchar("email_notifications", { length: 50 }).default("enabled"),
    taskReminders: varchar("task_reminders", { length: 50 }).default("enabled"),
    weeklyDigest: varchar("weekly_digest", { length: 50 }).default("disabled"),
    pushNotifications: varchar("push_notifications", { length: 50 }).default("disabled"),
    ...legacyDates(),
  },
  (t) => [
    foreignKey({
      name: "user_preferences_user_id_fkey",
      columns: [t.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
  ],
);

export const tasks = pgTable(
  "tasks",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    userId: varchar("user_id", { length: 255 }).notNull(),
    title: varchar({ length: 255 }).notNull(),
    description: text(),
    revision: integer().notNull().default(1),
    status: taskStatus().notNull().default("todo"),
    dueDate: timestamp("due_date"),
    completedAt: timestamp("completed_at"),
    ...legacyDates(),
  },
  (t) => [
    foreignKey({
      name: "tasks_user_id_fkey",
      columns: [t.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
    index("tasks_owner_time").on(t.userId, t.createdAt.desc(), t.id.desc()),
    index("tasks_owner_status_time").on(t.userId, t.status, t.createdAt.desc(), t.id.desc()),
  ],
);

// Better Auth's property names and physical column names match the migrated tables.
export const account = pgTable(
  "account",
  {
    id: text().primaryKey(),
    userId: text().notNull(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    password: text(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: instant("accessTokenExpiresAt"),
    refreshTokenExpiresAt: instant("refreshTokenExpiresAt"),
    scope: text(),
    createdAt: instant("createdAt").notNull().defaultNow(),
    updatedAt: instant("updatedAt").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "account_userId_fkey",
      columns: [t.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
    unique("account_providerId_accountId_key").on(t.providerId, t.accountId),
    index("account_user").on(t.userId),
  ],
);

export const session = pgTable(
  "session",
  {
    id: text().primaryKey(),
    token: text().notNull().unique("session_token_key"),
    userId: text().notNull(),
    expiresAt: instant("expiresAt").notNull(),
    ipAddress: text(),
    userAgent: text(),
    createdAt: instant("createdAt").notNull(),
    updatedAt: instant("updatedAt").notNull(),
  },
  (t) => [
    foreignKey({
      name: "session_userId_fkey",
      columns: [t.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
    index("session_owner_idx").on(t.userId),
    index("session_expiry").on(t.expiresAt),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: instant("expiresAt").notNull(),
    createdAt: instant("createdAt").notNull(),
    updatedAt: instant("updatedAt").notNull(),
  },
  (t) => [
    index("verification_lookup").on(t.identifier),
    index("verification_expiry").on(t.expiresAt),
  ],
);

export const requests = pgTable(
  "requests",
  {
    bucket: text().primaryKey(),
    hits: integer().notNull(),
    untilAt: instant("until_at").notNull(),
  },
  (t) => [index("requests_expiry").on(t.untilAt)],
);

export const mail = pgTable(
  "mail",
  {
    id: uuid().primaryKey().defaultRandom(),
    recipient: text().notNull(),
    subject: text().notNull(),
    link: text().notNull().unique("mail_link_key"),
    createdAt: instant("created_at").notNull().defaultNow(),
    attempts: integer().notNull().default(0),
    retryAt: instant("retry_at").notNull().defaultNow(),
    capture: boolean().notNull(),
  },
  (t) => [
    index("mail_pending").on(t.capture, t.attempts, t.createdAt),
    index("mail_expiry").on(t.createdAt),
  ],
);

export const billing = pgTable(
  "billing",
  {
    userId: text("user_id").primaryKey(),
    plan: text({ enum: ["free", "pro", "enterprise"] })
      .notNull()
      .default("free"),
    customerId: text("customer_id").unique("billing_customer_id_key"),
    subscriptionId: text("subscription_id").unique("billing_subscription_id_key"),
    status: text(),
    priceId: text("price_id"),
    periodEnd: instant("period_end"),
    cancelAtEnd: boolean("cancel_at_end").notNull().default(false),
    checkoutUrl: text("checkout_url"),
    checkoutUntil: instant("checkout_until"),
    customerVerified: boolean("customer_verified").notNull().default(false),
  },
  (t) => [
    foreignKey({
      name: "billing_user_id_fkey",
      columns: [t.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
    check("billing_plan_check", sql`${t.plan} in ('free','pro','enterprise')`),
  ],
);

export const stripeEvents = pgTable("stripe_events", {
  id: text().primaryKey(),
  kind: text().notNull(),
  receivedAt: instant("received_at").notNull().defaultNow(),
});
