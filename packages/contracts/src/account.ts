import { z } from "zod";
import { statusSchema } from "./tasks";
const name = z.string().trim().min(1, "Enter your name").max(255);
const email = z.email("Enter a valid email address").max(255).toLowerCase();
const password = z.string().min(12, "Use at least 12 characters").max(128);
const token = z.string().min(1).max(1000);
export const signInInput = z.strictObject({
  email,
  password: z.string().min(1, "Enter your password").max(255),
});
export const signUpInput = z.strictObject({ name, email, password });
export const passwordInput = z.strictObject({ password: signInInput.shape.password });
export const forgotInput = z.strictObject({ email });
export const verifyInput = z.strictObject({ token });
export const resetInput = z.strictObject({ token, password });
export const profileInput = z.strictObject({
  name,
  theme: z.enum(["system", "light", "dark"]),
  timezone: z
    .string()
    .max(100)
    .refine(
      (value) => value === "UTC" || Intl.supportedValuesOf("timeZone").includes(value),
      "Select a timezone",
    ),
  defaultStatus: statusSchema,
});
export const viewer = profileInput.extend({ id: z.string(), email });
export const emailDelivery = z.strictObject({
  delivery: z.enum(["configured", "restricted", "disabled"]),
});
export const inbox = z.array(
  z.strictObject({ recipient: z.string(), subject: z.string(), link: z.url() }),
);
export type Viewer = z.infer<typeof viewer>;
export type ProfileInput = z.infer<typeof profileInput>;
export const success = z.strictObject({ ok: z.literal(true) });
