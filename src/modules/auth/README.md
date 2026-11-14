# Authentication & Users (AUT)

Status: SKELETON (Sprint 0). Layer 1, core module.

- Public interface: `index.ts` (`CreateModule(ctx)`, `manifest`)
- API prefixes: `/auth`, `/users`, `/roles`, `/doctors$`, `/break-glass`
- Permissions: `users.read`, `users.manage`, `breakglass.use`, `breakglass.review`
- Events emitted: UserLoggedIn, UserLoggedOut, UserDeactivated, BreakGlassStarted; consumed: UserDeactivated
- Folders: routes/ service/ repository/ validation/ types/ events/ ui/ tests/
- Specs: specs/component-design.md, specs/api-specification.md, specs/ba/user-stories.md (AUT)
- Rules: see src/modules/README.md (ModuleContext API, naming, isolation).
