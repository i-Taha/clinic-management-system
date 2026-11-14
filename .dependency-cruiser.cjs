/** Dependency rules (constitution Article 4, ADR-004): no cycles; modules talk only through index.ts / shared contracts. */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular dependencies are forbidden.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'modules-only-via-public-interface',
      severity: 'error',
      comment: 'A module may import another module only through its index.ts (public interface).',
      from: { path: '^src/modules/([^/]+)/' },
      to: {
        path: '^src/modules/([^/]+)/',
        pathNot: ['^src/modules/$1/', '^src/modules/[^/]+/index\\.ts$', '^src/modules/README'],
      },
    },
    {
      name: 'shared-must-not-import-modules',
      severity: 'error',
      comment: 'The shared kernel must not depend on feature modules.',
      from: { path: '^src/shared/' },
      to: { path: '^src/modules/' },
    },
    {
      name: 'shared-must-not-import-app',
      severity: 'error',
      from: { path: '^src/shared/' },
      to: { path: '^src/app/' },
    },
    {
      name: 'modules-must-not-import-app',
      severity: 'error',
      comment: 'Modules receive dependencies through ModuleContext, never from the composition root.',
      from: { path: '^src/modules/' },
      to: { path: '^src/app/' },
    },
    {
      name: 'ui-must-not-import-server-code',
      severity: 'error',
      from: { path: '/ui/|^src/app/ui-shell/|^src/shared/ui-kit/' },
      to: { path: '^src/shared/(db|crypto|http|events|config|logger)/|/repository/|/service/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    exclude: { path: '\\.test\\.tsx?$|/tests/' },
    includeOnly: '^(src|database)/',
  },
};
