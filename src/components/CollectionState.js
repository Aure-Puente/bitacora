import React from 'react';

import { friendlyError } from '../utils/firebaseErrors';
import EmptyState from './EmptyState';
import Skeleton from './Skeleton';

// Muestra un skeleton mientras carga o el error de una colección; si no hay ninguno, el contenido.
// skeleton: 'list' | 'cards' | 'grid' | 'form' | 'detail'  (la forma de lo que va a aparecer)
export default function CollectionState({ loading, error, children, skeleton = 'list', count }) {
  if (loading) return <Skeleton variant={skeleton} count={count} padded={false} />;
  if (error) {
    return (
      <EmptyState
        icon="cloud-alert-outline"
        title="No pudimos cargar esta sección"
        subtitle={friendlyError(error)}
      />
    );
  }
  return children;
}
