import { defineConfig } from '@playwright/test';

// PORT lets several checkouts run their tests side by side
const port = Number(process.env.PORT ?? 5199);

export default defineConfig({
  testDir: 'e2e',
  retries: 0,
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 1200, height: 900 } },
  // Clip paths, 3D transforms and pointer events differ most between engines: every test on all
  // three (`--project chromium` for a quick run)
  projects: ['chromium', 'webkit', 'firefox'].map((name) => ({
    name,
    use: { browserName: name as 'chromium' | 'firefox' | 'webkit' },
  })),
  webServer: {
    command: `pnpm exec vite demo --port ${port} --strictPort`,
    reuseExistingServer: true,
    url: `http://localhost:${port}`,
  },
});
