import { createStubBios } from './bios';
import { Bus } from './bus';
import { CartridgeHeader, parseCartridgeHeader } from './cartridge';

export const SCREEN_WIDTH = 240;
export const SCREEN_HEIGHT = 160;

/**
 * Top-level emulator. Owns all hardware components; the frontend only talks
 * to this class. CPU, PPU, APU, DMA and timers are added in later phases.
 */
export class Gba {
  readonly bus = new Bus();
  /** RGB555 framebuffer, written by the PPU (Phase 4). */
  readonly framebuffer = new Uint16Array(SCREEN_WIDTH * SCREEN_HEIGHT);

  private header: CartridgeHeader | null = null;
  private usingStubBios = true;

  constructor() {
    this.bus.loadBios(createStubBios());
  }

  loadBios(data: Uint8Array): void {
    this.bus.loadBios(data);
    this.usingStubBios = false;
  }

  loadRom(data: Uint8Array): CartridgeHeader {
    const header = parseCartridgeHeader(data);
    this.bus.loadRom(data);
    this.header = header;
    return header;
  }

  get cartridgeHeader(): CartridgeHeader | null {
    return this.header;
  }

  get hasOfficialBios(): boolean {
    return !this.usingStubBios;
  }
}
