import type { ReactNode } from "react";
import type { Pool } from "pg";
import type { NavItem, Viewer } from "@workspace/ui/layout";
import type { membership } from "@workspace/payment/plans";
import { navigation, featurePage, featureAction, featureSettings } from "./tasks/routes.js";
import { seedFeature } from "./tasks/model.js";

// The workspace owns authentication. The selected feature owns its queries and mutations.
interface Product {
  navigation: NavItem[];
  page(
    pool: Pool,
    user: string,
    viewer: Viewer,
    path: string,
    query: unknown,
    plan: Awaited<ReturnType<typeof membership>>,
  ): Promise<ReactNode>;
  action(pool: Pool, user: string, path: string, body: unknown, query: unknown): Promise<string>;
  settings(pool: Pool, user: string): Promise<ReactNode> | ReactNode;
  seed(pool: Pool, user: string): Promise<void>;
}
export const product: Product = {
  navigation,
  page: featurePage,
  action: featureAction,
  settings: featureSettings,
  seed: seedFeature,
};
