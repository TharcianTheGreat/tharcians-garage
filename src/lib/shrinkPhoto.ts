/** The two sizes stored of every photo: one for the car's page, a small one for the garage cards. */
export interface ShrunkPhoto {
  full: Blob;
  thumb: Blob;
}

const FULL_SIDE = 1600;
const THUMB_SIDE = 480;

async function draw(img: HTMLImageElement, longest: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, longest / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  // JPEG has no transparency: without this a transparent PNG would turn black.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  // JPEG, because Safari cannot write WebP.
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality));
  if (!blob) throw new Error('toBlob');
  return blob;
}

/**
 * Makes a phone photo small enough to store. Redrawing also turns it upright and drops everything
 * hidden in the file, such as where it was taken. Throws if the browser cannot open the picture.
 */
export async function shrinkPhoto(file: Blob): Promise<ShrunkPhoto> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { full: await draw(img, FULL_SIDE, 0.82), thumb: await draw(img, THUMB_SIDE, 0.78) };
  } finally {
    URL.revokeObjectURL(url);
  }
}
