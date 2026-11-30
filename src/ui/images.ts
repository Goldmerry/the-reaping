import { ImportError } from '../io/errors';

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode failed')); };
    img.src = url;
  });
}

/** Center-crops an uploaded picture to a small square JPEG data URL. */
export async function fileToSquareJpeg(file: File, size = 256, quality = 0.8): Promise<string> {
  let img: HTMLImageElement;
  try {
    if (!file.type.startsWith('image/')) throw new Error('not an image');
    img = await loadImage(file);
  } catch {
    throw new ImportError("That image couldn't be loaded.");
  }
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  if (!side) throw new ImportError("That image couldn't be loaded.");
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) throw new ImportError("That image couldn't be loaded.");
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', quality);
}
