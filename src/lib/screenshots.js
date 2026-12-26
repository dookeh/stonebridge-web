// Shrinks pictures in the browser before they go to the game server, and remembers opened ones.
import { api } from './testplanApi';

const PREFIX = 'data:image/jpeg;base64,';
const cache = new Map(); // id -> promise of a data URL

/** Any picture the browser can open -> base64 JPEG no bigger than maxKb. */
export async function shrink(file, maxKb) {
  let img;
  try {
    img = await createImageBitmap(file);
  } catch {
    throw new Error('Your browser can\'t open that picture. Try a PNG or JPG.');
  }
  const limit = maxKb * 1024 * (4 / 3);
  let scale = Math.min(1, 1920 / Math.max(img.width, img.height));
  for (let tries = 0; tries < 6; tries += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.55]) {
      const url = canvas.toDataURL('image/jpeg', quality);
      if (url.startsWith(PREFIX) && url.length - PREFIX.length <= limit) return url.slice(PREFIX.length);
    }
    scale *= 0.75;
  }
  throw new Error('That picture is too big to send.');
}

export function remember(id, data) {
  cache.set(id, Promise.resolve(PREFIX + data));
}

export function loadShot(token, id) {
  if (!cache.has(id)) {
    const p = api.shot(token, id).then((d) => PREFIX + d.data);
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return cache.get(id);
}
