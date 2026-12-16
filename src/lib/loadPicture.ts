// Kept for as long as the app runs: a picture still in memory is shown without asking the network again,
// so a quiz that has started can be finished offline.
const loaded = new Map<string, HTMLImageElement>();

export const isPictureLoaded = (src: string): boolean => loaded.has(src);

/** Fetches a picture ahead of time. Resolves to false when it can't be loaded; never rejects. */
export function loadPicture(src: string): Promise<boolean> {
  if (loaded.has(src)) return Promise.resolve(true);
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      loaded.set(src, image);
      resolve(true);
    };
    image.onerror = () => resolve(false);
    image.src = src;
  });
}
