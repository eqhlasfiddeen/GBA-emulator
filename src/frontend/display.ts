import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../core/gba';

/** Expand a 5-bit colour channel to 8 bits. */
function expand5(c: number): number {
  return (c << 3) | (c >>> 2);
}

/** Convert an RGB555 colour (GBA format: 0bbbbbgggggrrrrr) to packed RGBA (little-endian ABGR). */
export function rgb555ToRgba(color: number): number {
  const r = expand5(color & 0x1f);
  const g = expand5((color >>> 5) & 0x1f);
  const b = expand5((color >>> 10) & 0x1f);
  return ((0xff << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

/** Presents an RGB555 framebuffer on a canvas. */
export class Display {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private readonly pixels: Uint32Array;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context not available');
    this.ctx = ctx;
    this.image = ctx.createImageData(SCREEN_WIDTH, SCREEN_HEIGHT);
    this.pixels = new Uint32Array(this.image.data.buffer);
  }

  present(framebuffer: Uint16Array): void {
    for (let i = 0; i < framebuffer.length; i++) {
      this.pixels[i] = rgb555ToRgba(framebuffer[i]);
    }
    this.ctx.putImageData(this.image, 0, 0);
  }
}

/** Fill a framebuffer with colour bars, shown until the PPU exists. */
export function drawTestPattern(framebuffer: Uint16Array): void {
  const bars = [0x7fff, 0x03ff, 0x7fe0, 0x03e0, 0x7c1f, 0x001f, 0x7c00, 0x0000];
  const barWidth = SCREEN_WIDTH / bars.length;
  for (let y = 0; y < SCREEN_HEIGHT; y++) {
    for (let x = 0; x < SCREEN_WIDTH; x++) {
      framebuffer[y * SCREEN_WIDTH + x] = bars[Math.floor(x / barWidth)];
    }
  }
}
