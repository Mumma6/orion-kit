import { SessionBoundary } from "../../../features/session/workspace";
import { requireSession } from "../../../features/session/server";
import { Insights } from "../../../features/tasks/insights";
import { parseFilters } from "../../../features/tasks/presentation";

export const metadata = { title: "Insights" };

export default async function Analytics() {
  const { viewer, api } = await requireSession();
  const data = await api.tasks.list(parseFilters({}));
  return (
    <SessionBoundary actor={viewer.id}>
      <Insights data={data} timezone={viewer.timezone} />
    </SessionBoundary>
  );
}
