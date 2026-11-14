// Bundles the server (launcher + all modules) into ONE file: dist/server/launcher.cjs.
// better-sqlite3 stays external because it is a native module.
import { build } from 'esbuild';

await build({
  entryPoints: ['src/app/launcher.ts'],
  outfile: 'dist/server/launcher.cjs',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  external: ['better-sqlite3'],
  sourcemap: false,
  minify: false,
  logLevel: 'info',
});
await build({
  entryPoints: ['src/app/migrate-cli.ts'],
  outfile: 'dist/server/migrate.cjs',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  external: ['better-sqlite3'],
  logLevel: 'info',
});
