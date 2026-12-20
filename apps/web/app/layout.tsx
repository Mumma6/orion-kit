import type { Metadata } from "next";
import type { ReactNode } from "react";
import { brand } from "@workspace/config/brand";
import { ThemeProvider } from "@workspace/ui/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: brand.name + " · TypeScript SaaS starter",
  description: brand.description,
  referrer: "no-referrer",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
