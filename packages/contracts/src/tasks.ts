import { z } from "zod";
export const statuses = ["todo", "in-progress", "completed", "cancelled"] as const;
export const statusSchema = z.enum(statuses);
export type Status = z.infer<typeof statusSchema>;
export const pageSize = 8;
export const taskInput = z.strictObject({
  title: z.string().trim().min(1, "Enter a title").max(255),
  description: z.string().trim().max(1000),
  status: statusSchema,
  due: z.iso.date().nullable(),
});
const revision = z.int().positive().max(2147483647);
export const taskChange = z.union([
  taskInput.extend({ revision }),
  z.strictObject({ status: statusSchema }),
]);
export type TaskChange = z.infer<typeof taskChange>;
// Older installations allowed whitespace-only titles and longer notes. Never rewrite them on read.
export const taskSchema = taskInput.extend({
  title: z.string(),
  description: z.string(),
  revision,
  id: z.int().positive(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export const taskQuery = z.strictObject({
  q: z.string().trim().max(120).default(""),
  status: z.enum(["all", ...statuses]).default("all"),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
});
export const taskPage = z.strictObject({
  items: z.array(taskSchema).max(pageSize),
  total: z.int().nonnegative(),
  filtered: z.int().nonnegative(),
  activity: z.strictObject({
    createdThisWeek: z.int().nonnegative(),
    completedThisWeek: z.int().nonnegative(),
    createdThisMonth: z.int().nonnegative(),
  }),
  counts: z.record(statusSchema, z.int().nonnegative()),
  page: z.int().positive(),
  pageSize: z.literal(pageSize),
});
export type TaskInput = z.infer<typeof taskInput>;
export type Task = z.infer<typeof taskSchema>;
export type TaskQuery = z.infer<typeof taskQuery>;
export type TaskPage = z.infer<typeof taskPage>;
