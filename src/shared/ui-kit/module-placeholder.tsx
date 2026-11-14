import { Badge } from './badge';
import { EmptyState } from './empty-state';

/** Shown by module skeletons until their real pages exist. */
export function ModulePlaceholder({ title, code }: { title: string; code: string }) {
  return (
    <div>
      <h1>{title}</h1>
      <EmptyState
        title="Coming soon"
        message={`The ${title} screens are not implemented yet.`}
        action={<Badge kind="info">{code} skeleton</Badge>}
      />
    </div>
  );
}
