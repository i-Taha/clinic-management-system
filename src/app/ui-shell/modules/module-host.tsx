import { createElement, lazy, Suspense, useMemo, type ComponentType, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Banner, EmptyState, Skeleton, type ModuleUi } from '../../../shared/ui-kit';
import { useAuth } from '../auth/auth-context';
import { ModuleErrorBoundary } from './module-error-boundary';
import { ResolveHomePath } from './home-path';
import { GetNavItems, GetRegisteredModules, type RegisteredModule } from './module-registry';
import { CanOpenRoute } from './route-access';

function ModuleRoutes({ ui }: { ui: ModuleUi }) {
  return (
    <Routes>
      {ui.routes.map((route) =>
        route.path === '' ? (
          <Route key="index" index element={route.element} />
        ) : (
          <Route key={route.path} path={route.path} element={route.element} />
        ),
      )}
    </Routes>
  );
}

function CreateLazyModule(module: RegisteredModule): ComponentType {
  return lazy(async () => {
    const { moduleUi } = await module.loadUi();
    return { default: () => <ModuleRoutes ui={moduleUi} /> };
  });
}

function ModuleScreen({ module, children }: { module: RegisteredModule; children: ReactNode }) {
  const { HasPermission } = useAuth();
  const { pathname } = useLocation();
  const allowed = CanOpenRoute(pathname, module.manifest.ui.navItems, HasPermission);
  if (!allowed) {
    return (
      <Banner kind="warning" title="Access restricted">
        Your role does not include access to {module.manifest.name}.
      </Banner>
    );
  }
  return (
    <ModuleErrorBoundary moduleName={module.manifest.name}>
      <Suspense fallback={<Skeleton />}>{children}</Suspense>
    </ModuleErrorBoundary>
  );
}

/** Mounts every module's UI under its base path(s); chunks load lazily on first visit. */
export function ModuleHost() {
  const { user } = useAuth();
  const modules = useMemo(
    () =>
      GetRegisteredModules().map((module) => ({ module, screen: createElement(CreateLazyModule(module)) })),
    [],
  );
  const home = ResolveHomePath(GetNavItems(user?.permissions ?? []));

  return (
    <Routes>
      <Route
        path="/"
        element={
          home ? (
            <Navigate to={home} replace />
          ) : (
            <EmptyState title="Welcome" message="Your role has no screens assigned yet." />
          )
        }
      />
      <Route path="/login" element={<Navigate to="/" replace />} />
      {modules.flatMap(({ module, screen }) =>
        module.basePaths.map((basePath) => (
          <Route
            key={`${module.manifest.code}-${basePath}`}
            path={`${basePath}/*`}
            element={<ModuleScreen module={module}>{screen}</ModuleScreen>}
          />
        )),
      )}
      <Route path="*" element={<EmptyState title="Page not found" message="That page does not exist." />} />
    </Routes>
  );
}
