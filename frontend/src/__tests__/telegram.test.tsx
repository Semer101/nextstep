import "@testing-library/jest-dom/vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, it, expect, vi } from "vitest";
import { api } from "../api/client";
import { TelegramPanel } from "../components/TelegramPanel";

const founder = { id: 12, business_name: "Studio", business_description: "Design",
  business_stage: "mvp" as const, main_goal: "Launch", available_minutes_per_day: 45, created_at: "" };
const disconnected = { enabled: true, scheduler: true, username: "studio_bot", preferences: null };
afterEach(() => { vi.restoreAllMocks(); });

it("connects the selected workspace, edits notifications and disconnects", async () => {
  const user = userEvent.setup();
  const prefs = { timezone: "UTC", daily: null, reminder: null };
  vi.spyOn(api, "telegram").mockResolvedValueOnce(disconnected)
    .mockResolvedValueOnce({ ...disconnected, preferences: prefs }).mockResolvedValue(disconnected);
  vi.spyOn(api, "linkTelegram").mockResolvedValue({ code: "example", expires: Date.now() / 1000 + 300 });
  vi.spyOn(api, "saveTelegram").mockImplementation(async (_, body) => body);
  vi.spyOn(api, "disconnectTelegram").mockResolvedValue(undefined);
  render(<TelegramPanel founder={founder} />);
  await user.click(await screen.findByText("Connect Telegram"));
  expect(api.linkTelegram).toHaveBeenCalledWith(12);
  expect(await screen.findByText("/start example")).toBeVisible();
  await user.click(screen.getByText("Refresh status"));
  fireEvent.change(await screen.findByLabelText("Daily priorities"), { target: { value: "08:00" } });
  await user.click(screen.getByText("Save preferences"));
  expect(api.saveTelegram).toHaveBeenCalledWith(12, { ...prefs, daily: "08:00" });
  await user.click(screen.getByText("Disconnect Telegram"));
  expect(api.disconnectTelegram).toHaveBeenCalledWith(12);
  expect(await screen.findByText("Connect Telegram")).toBeVisible();
});

it("shows failed status requests and supports retry with an unconfigured server", async () => {
  vi.spyOn(api, "telegram").mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValue({ ...disconnected, enabled: false });
  render(<TelegramPanel founder={founder} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Offline");
  await userEvent.click(screen.getByText("Refresh status"));
  expect(await screen.findByText(/not configured/)).toBeVisible();
  expect(screen.queryByText("Connect Telegram")).toBeNull();
});