import { defineConfig } from "@playwright/test";
import os from "node:os";
import path from "node:path";

const e2eDbPath = path.join(os.tmpdir(), `nextstep_e2e_${process.pid}.db`);

export default defineConfig({
  testDir: "./e2e",
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:15173",
    headless: true,
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
  webServer: [
    {
      command: `..\\backend\\.venv\\Scripts\\python.exe -m uvicorn app.main:app --app-dir ..\\backend --host 127.0.0.1 --port 18000`,
      url: "http://127.0.0.1:18000/api/health",
      reuseExistingServer: false,
      env: {
        NEXTSTEP_DB_PATH: e2eDbPath,
        TAVILY_API_KEY: "",
      },
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 15173",
      url: "http://127.0.0.1:15173",
      reuseExistingServer: false,
      env: {
        VITE_API_TARGET: "http://127.0.0.1:18000",
      },
    },
  ],
});
