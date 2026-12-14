import { useEffect, useState } from 'react';

export type Viewport = { width: number; height: number; safeBottom: number };

function read(): Viewport {
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    // base.css pads the body with the safe areas; env() itself can't be read from JavaScript.
    safeBottom: parseFloat(getComputedStyle(document.body).paddingBottom) || 0,
  };
}

/** Window size in CSS pixels; follows rotation and iPad split view. */
export function useViewport(): Viewport {
  const [viewport, setViewport] = useState(read);

  useEffect(() => {
    const update = () => setViewport(read());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return viewport;
}
