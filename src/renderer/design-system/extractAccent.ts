import {
  argbFromRgb,
  hexFromArgb,
  QuantizerCelebi,
  Score
} from '@material/material-color-utilities';

export async function extractAccentFromImage(imageUrl: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight, 1);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(img, 0, 0, w, h);

        const imageData = ctx.getImageData(0, 0, w, h).data;
        const pixels: number[] = [];

        for (let i = 0; i < imageData.length; i += 4) {
          const alpha = imageData[i + 3];
          if (alpha < 200) continue;
          const r = imageData[i];
          const g = imageData[i + 1];
          const b = imageData[i + 2];
          pixels.push(argbFromRgb(r, g, b));
        }

        if (pixels.length === 0) {
          resolve(null);
          return;
        }

        const quantized = QuantizerCelebi.quantize(pixels, 128);
        const ranked = Score.score(quantized);
        if (ranked.length === 0) {
          resolve(null);
          return;
        }

        resolve(hexFromArgb(ranked[0]).toUpperCase());
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => resolve(null);
    img.src = imageUrl;
  });
}
