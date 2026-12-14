import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: { NODE_ENV: 'test', ENABLE_OSM_SEARCH: 'false', LLM_PROVIDER: 'rule-engine' },
    fileParallelism: false,
  },
});
