import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts', 'src/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      MONGODB_URI: 'mongodb://localhost:27017/sevasadan-test',
      JWT_ACCESS_SECRET: 'test-access-secret-test-access-secret',
      OTP_SECRET: 'test-otp-secret-test-otp-secret-ab',
    },
  },
});
