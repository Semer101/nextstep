import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Layout } from "../components/Layout";
import { LevelBadge, PlanStatusBadge, TaskStatusBadge } from "../components/StatusBadge";
import type { Founder } from "../types";

const SAMPLE_FOUNDER: Founder = {
  id: 1,
  business_name: "Atelier Nord",
  business_description: "Online clothing brand",
  business_stage: "validation",
  main_goal: "Validate pricing",
  available_minutes_per_day: 120,
  created_at: "2026-12-17T00:00:00Z",
};

describe("StatusBadge", () => {
  it("renders task, level, and plan badges", () => {
    render(
      <div>
        <TaskStatusBadge status="in_progress" />
        <LevelBadge label="Imp" level="critical" />
        <PlanStatusBadge status="proposed" />
      </div>
    );
    expect(screen.getByText("in progress")).toBeInTheDocument();
    expect(screen.getByText("Imp: critical")).toBeInTheDocument();
    expect(screen.getByText("proposed")).toBeInTheDocument();
  });
});

describe("Layout", () => {
  it("displays pending approval badge and handles navigation & demo seed", async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    const onSeedDemo = vi.fn();

    render(
      <Layout
        founders={[SAMPLE_FOUNDER]}
        activeFounder={SAMPLE_FOUNDER}
        onSelectFounder={vi.fn()}
        onSeedDemo={onSeedDemo}
        seedingDemo={false}
        activePage="command_center"
        onNavigate={onNavigate}
        pendingReviewCount={3}
      >
        <div>Workspace Content</div>
      </Layout>
    );

    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("Workspace Content")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Workflows & Approvals/i }));
    expect(onNavigate).toHaveBeenCalledWith("workflows");

    await user.click(screen.getByRole("button", { name: /Load Clothing Brand Demo/i }));
    expect(onSeedDemo).toHaveBeenCalledTimes(1);
  });
});
