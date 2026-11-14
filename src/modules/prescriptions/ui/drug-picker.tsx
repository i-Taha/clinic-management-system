import { useEffect, useState } from 'react';
import { TextField } from '../../../shared/ui-kit';
import { SearchDrugs, ToMessage, type DrugHit } from './rx-api';

const MIN_CHARS = 2;
const DEBOUNCE_MS = 250;

/** Searches the pharmacy catalogue (INV) by name or SKU. Picking a hit adds a line with that catalogue item. */
export function DrugPicker({ onPick }: { onPick: (hit: DrugHit) => void }) {
  const [text, setText] = useState('');
  const [hits, setHits] = useState<DrugHit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (text.trim().length < MIN_CHARS) {
      setHits([]);
      setSearched(false);
      return undefined;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      SearchDrugs(text.trim())
        .then((result) => {
          if (cancelled) return;
          setHits(result);
          setError(null);
          setSearched(true);
        })
        .catch((cause: unknown) => {
          if (!cancelled) setError(ToMessage(cause, 'Could not search the catalogue'));
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [text]);

  return (
    <div className="rx-picker">
      <TextField
        label="Find a drug in the catalogue"
        hint="Type at least 2 characters of the name or SKU"
        value={text}
        error={error ?? undefined}
        onChange={(event) => setText(event.target.value)}
      />
      {searched && hits.length === 0 ? <p className="rx-muted">No active catalogue item matches.</p> : null}
      {hits.length > 0 ? (
        <ul className="rx-picker__list" aria-label="Catalogue matches">
          {hits.map((hit) => (
            <li key={hit.itemId}>
              <button
                type="button"
                className="rx-picker__hit"
                onClick={() => {
                  onPick(hit);
                  setText('');
                }}
              >
                <strong>{hit.name}</strong> <span className="rx-muted">{hit.sku} - {hit.availableQuantity} {hit.unit} available</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
