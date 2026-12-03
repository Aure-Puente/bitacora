import { useMemo } from 'react';

import useTripCollection, { createdMs } from './useTripCollection';

// Entradas del diario, en orden de carga.
export default function useJournal(tripId) {
  const { items, loading, error } = useTripCollection(tripId, 'journal');
  const entries = useMemo(
    () => items.slice().sort((a, b) => createdMs(a) - createdMs(b) || a.id.localeCompare(b.id)),
    [items]
  );
  return { entries, loading, error };
}
