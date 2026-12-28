import { useEffect, useState } from 'react';
import type { PhotoSize } from '../data/backend';
import { photoUrl } from '../data/photoUrls';
import { CarDrawing } from './CarDrawing';

interface Props {
  id: string;
  size: PhotoSize;
  alt: string;
  /** For the drawing shown when the photo cannot be loaded. */
  color: string;
}

export function StoredPhoto({ id, size, alt, color }: Props) {
  const [state, setState] = useState<{ id: string; url?: string; failed?: boolean }>({ id });
  useEffect(() => {
    let stale = false;
    photoUrl(id, size).then(
      (url) => { if (!stale) setState({ id, url }); },
      () => { if (!stale) setState({ id, failed: true }); },
    );
    return () => { stale = true; };
  }, [id, size]);

  if (state.id !== id || (!state.url && !state.failed)) return null; // still loading: the lit background shows
  if (state.failed) return <CarDrawing color={color} />;
  return <img className="photo" src={state.url} alt={alt} onError={() => setState({ id, failed: true })} />;
}
