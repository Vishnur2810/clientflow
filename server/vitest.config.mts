import 'dotenv/config';
import { defineConfig } from 'vitest/config';

// Tests use their own schema, so they never touch development records.
const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!);
url.searchParams.set('schema', 'test');
process.env.DATABASE_URL = url.toString();

export default defineConfig({
  test: { globalSetup: './tests/setup.ts', fileParallelism: false, env: { DATABASE_URL: url.toString(), JWT_SECRET: 'test-only-secret', CORS_ORIGIN: '' } },
});
