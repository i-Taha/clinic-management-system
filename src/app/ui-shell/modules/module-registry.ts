import type { ComponentType } from 'react';
import type { ModuleManifest } from '../../../shared/module-api';
import type { ModuleUi, NavItem } from '../../../shared/ui-kit';

/** Manifests are read EAGERLY (small JSON) so navigation is instant; screens are loaded lazily per module. */
const manifestFiles = import.meta.glob<ModuleManifest>('../../../modules/*/module.manifest.json', {
  eager: true,
  import: 'default',
});

const uiLoaders = import.meta.glob<{ moduleUi: ModuleUi }>('../../../modules/*/ui/module-ui.tsx');

export interface RegisteredModule {
  manifest: ModuleManifest;
  basePaths: string[];
  loadUi: () => Promise<{ moduleUi: ModuleUi }>;
}

function FolderOf(filePath: string): string {
  return filePath.split('/modules/')[1]?.split('/')[0] ?? '';
}

export function GetRegisteredModules(): RegisteredModule[] {
  return Object.entries(manifestFiles)
    .map(([filePath, manifest]) => {
      const folder = FolderOf(filePath);
      const loaderKey = Object.keys(uiLoaders).find((key) => FolderOf(key) === folder);
      const loadUi = loaderKey ? uiLoaders[loaderKey] : undefined;
      if (!loadUi) return null;
      return { manifest, basePaths: [manifest.ui.basePath, ...(manifest.ui.extraBasePaths ?? [])], loadUi };
    })
    .filter((entry): entry is RegisteredModule => entry !== null)
    .sort((a, b) => a.manifest.layer - b.manifest.layer);
}

export function GetNavItems(permissions: readonly string[]): NavItem[] {
  return GetRegisteredModules()
    .flatMap((module) => module.manifest.ui.navItems)
    .filter((item) => permissions.includes(item.permission))
    .sort((a, b) => a.order - b.order);
}

export type LazyModuleComponent = ComponentType;
