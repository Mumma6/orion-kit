import { TaskScreen, type Filters } from "../../../features/tasks/screen";

export const metadata = { title: "Tasks" };
export default async function Tasks({ searchParams }: { searchParams: Promise<Filters> }) {
  return <TaskScreen filters={await searchParams} />;
}
