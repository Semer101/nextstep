import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../api/client";

describe("api client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("handles successful JSON responses and 204 delete", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: 1, business_name: "Atelier Nord" }]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const founders = await api.listFounders();
    expect(founders).toHaveLength(1);
    expect(founders[0].business_name).toBe("Atelier Nord");
    expect(fetchMock).toHaveBeenCalledWith("/api/founders", expect.any(Object));

    await expect(api.deleteTask(5)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/tasks/5",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("extracts backend detail message on error status", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Ollama is not running locally." }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      })
    );

    await expect(api.generatePlan(1, {})).rejects.toThrow("Ollama is not running locally.");
  });

  it("propagates network failure cleanly", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("Network down"));
    await expect(api.health()).rejects.toThrow("Network down");
  });
});
