import { useMemo } from 'react';

import { commentsByEntry } from '../utils/journal';
import useTripCollection from './useTripCollection';

// Comentarios del diario de todo el viaje, agrupados por entrada.
export default function useJournalComments(tripId) {
  const { items, loading, error } = useTripCollection(tripId, 'journalComments');
  const byEntry = useMemo(() => commentsByEntry(items), [items]);
  return { byEntry, loading, error };
}
