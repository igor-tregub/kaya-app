import { type SVGProps, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ArtRef } from './manifest';

/** SVG transform that maps the art's canvas onto a slot: its anchor lands on (x, y) at the given height. */
export function slotTransform(art: ArtRef, slot: { x: number; y: number; height: number }): string {
  const scale = slot.height / art.height;
  return `translate(${slot.x - art.anchor.x * scale} ${slot.y - art.anchor.y * scale}) scale(${scale})`;
}

export interface ArtImageProps extends Omit<SVGProps<SVGImageElement>, 'href' | 'width' | 'ref'> {
  art: ArtRef;
  /** Where the art's anchor goes, in the surrounding SVG's coordinates. Defaults to drawing the canvas at 1:1 from (0, 0). */
  x?: number;
  y?: number;
  height?: number;
}

/** One picture from the manifest inside an `<svg>`, placed by its anchor, so SVG and PNG files are interchangeable. */
export function ArtImage({
  art,
  x = art.anchor.x,
  y = art.anchor.y,
  height = art.height,
  onError,
  ...rest
}: ArtImageProps) {
  // Browsers stretch their broken-picture icon over the whole canvas, so a failed file draws nothing.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === art.src;

  // A failed picture is tried again when the network is back or the app returns to the front.
  useEffect(() => {
    if (!failed) return;
    const retry = () => setFailedSrc(null);
    const retryIfVisible = () => document.visibilityState === 'visible' && retry();
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retryIfVisible);
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', retryIfVisible);
    };
  }, [failed]);

  // Not set in the markup: React builds elements before they are in the page, and a picture from
  // the cache can finish loading by then. React drops that event, and `onLoad` would never come.
  const ref = useRef<SVGImageElement>(null);
  useLayoutEffect(() => {
    ref.current?.setAttribute('href', art.src);
  }, [art.src, failed]);

  if (failed) return null;

  const scale = height / art.height;
  return (
    <image
      {...rest}
      ref={ref}
      onError={(event) => {
        setFailedSrc(art.src);
        onError?.(event);
      }}
      x={x - art.anchor.x * scale}
      y={y - art.anchor.y * scale}
      width={art.width * scale}
      height={height}
    />
  );
}
