export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <span className="cms-skeleton cms-skeleton--title" />
      {Array.from({ length: lines }, (_unused, index) => (
        <span
          key={index}
          className={`cms-skeleton ${index === lines - 1 ? 'cms-skeleton--short' : 'cms-skeleton--line'}`}
        />
      ))}
    </div>
  );
}
