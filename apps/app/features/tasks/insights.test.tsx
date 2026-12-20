import { pageSize, type TaskPage } from "@workspace/contracts/tasks";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Insights } from "./insights";

it("renders account-wide counts and the viewer’s calendar day for a one-result page", () => {
  const midnight = "2026-03-01T00:15:00.000Z";
  const data = {
    items: [
      {
        id: 1,
        revision: 1,
        title: "March launch",
        description: "",
        status: "completed",
        due: null,
        createdAt: midnight,
        updatedAt: midnight,
      },
    ],
    total: 9,
    filtered: 9,
    page: 2,
    pageSize,
    counts: { todo: 3, completed: 3, "in-progress": 0, cancelled: 3 },
    activity: { createdThisWeek: 2, completedThisWeek: 1, createdThisMonth: 5 },
  } satisfies TaskPage;
  const markup = renderToStaticMarkup(<Insights data={data} timezone="America/Los_Angeles" />);
  expect(markup).toContain("50%");
  expect(markup).toContain("3 of 6");
  expect(markup).toContain("Feb 28, 2026");
  expect(markup).toContain('href="/dashboard/tasks?status=completed"');
});
