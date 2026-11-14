import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'database/**/*.test.ts'],
    env: { NODE_ENV: 'test' },
    coverage: {
      provider: 'v8',
      include: ['src/shared/**/*.ts', 'src/app/**/*.ts', 'src/modules/**/service/**/*.ts'],
      exclude: [
        '**/*.test.ts',
        '**/*.d.ts',
        'src/app/ui-shell/**',
        'src/shared/ui-kit/**',
        'src/modules/**/ui/**',
      ],
    },
  },
});
