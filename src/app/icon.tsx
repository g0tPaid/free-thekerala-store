import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const size = { width: 64, height: 64 };
export const contentType = 'image/png';

// Use the palm and elephant artwork from the storefront's banner logo.
export default async function Icon() {
  const logo = await readFile(path.join(process.cwd(), 'public', 'logo-kerala-banner.png'));
  const src = 'data:image/png;base64,' + logo.toString('base64');
  return new ImageResponse(
    <div style={{ width: 64, height: 64, display: 'flex', overflow: 'hidden', background: '#f5f2ed' }}>
      <img src={src} alt="" style={{ position: 'absolute', width: 192, height: 71, left: -2, top: -3 }} />
    </div>,
    size,
  );
}
