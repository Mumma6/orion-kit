import { z } from "zod";
export const statuses = z.enum(["todo", "in-progress", "completed", "cancelled"]);
export const labels = {
  todo: "To do",
  "in-progress": "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};
