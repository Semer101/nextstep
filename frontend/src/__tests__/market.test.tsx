import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "../api/client";
import { MarketResearch } from "../components/MarketResearch";
import type { WorkflowExecution } from "../types";

afterEach(() => { vi.restoreAllMocks(); });
const report = {
  id: 17, founder_id: 3, workflow_key: "market_report", status: "PROPOSED",
  input_data: { idea: "Delivery" },
  ai_output: {
    summary: "Test urban demand", customers: ["Check pickup times"], opportunities: [],
    risks: [], assumptions: [], experiments: ["Interview merchants"], next_steps: [],
    competitors: [], evidence: [{ source_id: "S1", quote: "Example delivery routes." }],
    sources: [{ id: "S1", title: "Delivery options", url: "https://example.org/routes",
      retrieved_at: "2026-12-17", excerpt: "Example delivery routes." }],
  },
} as unknown as WorkflowExecution;

it("distinguishes missing live search from a successful report", async () => {
  vi.spyOn(api, "liveResearch").mockRejectedValue(new Error("Use supplied material instead."));
  render(<MarketResearch founderId={3} executions={[]} openWorkflows={vi.fn()} />);
  for (const field of screen.getAllByRole("textbox")) fireEvent.change(field, { target: { value: "Delivery" } });
  await userEvent.click(screen.getByText("Search and analyze"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Use supplied material");
  expect(screen.queryByText("Approve report")).toBeNull();
});

it("renders source context and gates saving and follow-ups by workflow status", async () => {
  const user = userEvent.setup();
  const approved = { ...report, status: "APPROVED" as const };
  const saved = { ...report, status: "EXECUTED" as const };
  vi.spyOn(api, "approveWorkflowExecution").mockResolvedValue(approved);
  vi.spyOn(api, "executeWorkflowExecution").mockResolvedValue(saved);
  vi.spyOn(api, "proposeFinding").mockResolvedValue({ ...report, workflow_key: "market_action" });
  const view = (row: WorkflowExecution) => <MarketResearch founderId={3} executions={[row]} openWorkflows={vi.fn()} />;
  const { rerender } = render(view(report));
  expect(screen.getByRole("link", { name: /Delivery options/ })).toHaveAttribute("href", "https://example.org/routes");
  expect(screen.getByText(/Original pages/)).toBeVisible();
  expect(screen.queryByText("Propose task")).toBeNull();
  await user.click(screen.getByText("Approve report"));
  expect(api.approveWorkflowExecution).toHaveBeenCalledWith(17);
  expect(api.executeWorkflowExecution).not.toHaveBeenCalled();
  rerender(view(approved));
  await user.click(screen.getByText("Save to Knowledge Base"));
  expect(api.executeWorkflowExecution).toHaveBeenCalledWith(17);
  rerender(view(saved));
  await user.click(screen.getByText("Propose goal"));
  expect(api.proposeFinding).toHaveBeenCalledWith(3, 17, "goal", "experiments", 0);
  expect(api.approveWorkflowExecution).toHaveBeenCalledTimes(1);
});