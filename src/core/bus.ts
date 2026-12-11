import { IoReg, IoRegisters, Dispcnt } from './io';
import {
  BIOS_SIZE,
  EWRAM_MASK,
  EWRAM_SIZE,
  IO_SIZE,
  IWRAM_MASK,
  IWRAM_SIZE,
  OAM_MASK,
  OAM_SIZE,
  PALETTE_MASK,
  PALETTE_SIZE,
  ROM_MASK,
  ROM_MAX_SIZE,
  Region,
  SRAM_MASK,
  SRAM_SIZE,
  VRAM_OBJ_START_BITMAP,
  VRAM_OBJ_START_TILED,
  VRAM_SIZE,
  vramOffset,
} from './memory_map';

/** Extract the byte selected by the low 2 address bits from a 32-bit value. */
function byteOf(word: number, addr: number): number {
  return (word >>> ((addr & 3) * 8)) & 0xff;
}

function rotateRight32(value: number, amount: number): number {
  amount &= 31;
  return amount === 0 ? value >>> 0 : ((value >>> amount) | (value << (32 - amount))) >>> 0;
}

/**
 * System bus / MMU. Routes CPU and DMA accesses to the right memory region,
 * applying mirroring, open-bus and per-region access-width quirks.
 *
 * Halfword and word accesses are force-aligned (as the GBA bus does).
 * ARM-specific rotation of misaligned loads is provided by
 * readWordRotated / readHalfRotated for the CPU to use.
 */
export class Bus {
  readonly bios = new Uint8Array(BIOS_SIZE);
  readonly ewram = new Uint8Array(EWRAM_SIZE);
  readonly iwram = new Uint8Array(IWRAM_SIZE);
  readonly io = new IoRegisters();
  readonly palette = new Uint8Array(PALETTE_SIZE);
  readonly vram = new Uint8Array(VRAM_SIZE);
  readonly oam = new Uint8Array(OAM_SIZE);
  readonly sram = new Uint8Array(SRAM_SIZE).fill(0xff);
  private rom = new Uint8Array(0);

  /**
   * Value returned for unmapped reads. On hardware this is the last
   * prefetched opcode; the CPU will keep it updated once implemented.
   */
  openBus = 0;

  /** Whether the CPU's PC is inside the BIOS. Wired to the CPU in Phase 2. */
  isPcInBios: () => boolean = () => true;

  /** Last BIOS word read while PC was in BIOS (returned when BIOS is protected). */
  private lastBiosRead = 0;

  // ---- Loading ----

  loadBios(data: Uint8Array): void {
    if (data.length > BIOS_SIZE) {
      throw new Error(`BIOS too large: ${data.length} bytes (max ${BIOS_SIZE})`);
    }
    this.bios.fill(0);
    this.bios.set(data);
  }

  loadRom(data: Uint8Array): void {
    if (data.length > ROM_MAX_SIZE) {
      throw new Error(`ROM too large: ${data.length} bytes (max ${ROM_MAX_SIZE})`);
    }
    this.rom = data.slice();
  }

  get romSize(): number {
    return this.rom.length;
  }

  // ---- Reads ----

  read8(addr: number): number {
    addr >>>= 0;
    switch (addr >>> 24) {
      case Region.BIOS:
        return addr < BIOS_SIZE ? byteOf(this.readBiosWord(addr), addr) : byteOf(this.openBus, addr);
      case Region.EWRAM:
        return this.ewram[addr & EWRAM_MASK];
      case Region.IWRAM:
        return this.iwram[addr & IWRAM_MASK];
      case Region.IO:
        return (addr & 0xffffff) < IO_SIZE ? this.io.read8(addr & 0x3ff) : byteOf(this.openBus, addr);
      case Region.PALETTE:
        return this.palette[addr & PALETTE_MASK];
      case Region.VRAM:
        return this.vram[vramOffset(addr)];
      case Region.OAM:
        return this.oam[addr & OAM_MASK];
      case Region.ROM_WS0_LO:
      case Region.ROM_WS0_HI:
      case Region.ROM_WS1_LO:
      case Region.ROM_WS1_HI:
      case Region.ROM_WS2_LO:
      case Region.ROM_WS2_HI:
        return this.readRom8(addr);
      case Region.SRAM:
      case Region.SRAM_MIRROR:
        return this.sram[addr & SRAM_MASK];
      default:
        return byteOf(this.openBus, addr);
    }
  }

  /** Halfword read. The address is force-aligned to 2 bytes. */
  read16(addr: number): number {
    addr = (addr & ~1) >>> 0;
    if (this.isSram(addr)) {
      // 8-bit bus: the byte is mirrored across the halfword.
      return this.read8(addr) * 0x0101;
    }
    return this.read8(addr) | (this.read8(addr + 1) << 8);
  }

  /** Word read. The address is force-aligned to 4 bytes. */
  read32(addr: number): number {
    addr = (addr & ~3) >>> 0;
    if (this.isSram(addr)) {
      return (this.read8(addr) * 0x01010101) >>> 0;
    }
    return (
      (this.read8(addr) |
        (this.read8(addr + 1) << 8) |
        (this.read8(addr + 2) << 16) |
        (this.read8(addr + 3) << 24)) >>>
      0
    );
  }

  /** ARM LDR: misaligned word loads rotate the aligned word right by 8*(addr & 3). */
  readWordRotated(addr: number): number {
    return rotateRight32(this.read32(addr), (addr & 3) * 8);
  }

  /** ARMv4 LDRH: misaligned halfword loads rotate the aligned halfword right by 8. */
  readHalfRotated(addr: number): number {
    return rotateRight32(this.read16(addr), (addr & 1) * 8);
  }

  // ---- Writes ----

  write8(addr: number, value: number): void {
    addr >>>= 0;
    value &= 0xff;
    switch (addr >>> 24) {
      case Region.PALETTE: {
        // Byte writes to palette RAM write the byte to both halves of the halfword.
        const offset = addr & PALETTE_MASK & ~1;
        this.palette[offset] = value;
        this.palette[offset + 1] = value;
        return;
      }
      case Region.VRAM: {
        // Byte writes to BG VRAM are duplicated across the halfword;
        // byte writes to OBJ VRAM are ignored.
        const offset = vramOffset(addr) & ~1;
        if (offset < this.vramObjStart()) {
          this.vram[offset] = value;
          this.vram[offset + 1] = value;
        }
        return;
      }
      case Region.OAM:
        // Byte writes to OAM are ignored.
        return;
      default:
        this.store8(addr, value);
    }
  }

  write16(addr: number, value: number): void {
    if (this.isSram(addr)) {
      this.store8(addr, value >>> ((addr & 1) * 8));
      return;
    }
    addr = (addr & ~1) >>> 0;
    this.store8(addr, value);
    this.store8(addr + 1, value >>> 8);
  }

  write32(addr: number, value: number): void {
    if (this.isSram(addr)) {
      this.store8(addr, value >>> ((addr & 3) * 8));
      return;
    }
    addr = (addr & ~3) >>> 0;
    this.store8(addr, value);
    this.store8(addr + 1, value >>> 8);
    this.store8(addr + 2, value >>> 16);
    this.store8(addr + 3, value >>> 24);
  }

  // ---- Internals ----

  /** Plain byte store with no width quirks (used by 16/32-bit writes). */
  private store8(addr: number, value: number): void {
    addr >>>= 0;
    value &= 0xff;
    switch (addr >>> 24) {
      case Region.EWRAM:
        this.ewram[addr & EWRAM_MASK] = value;
        return;
      case Region.IWRAM:
        this.iwram[addr & IWRAM_MASK] = value;
        return;
      case Region.IO:
        if ((addr & 0xffffff) < IO_SIZE) this.io.write8(addr & 0x3ff, value);
        return;
      case Region.PALETTE:
        this.palette[addr & PALETTE_MASK] = value;
        return;
      case Region.VRAM:
        this.vram[vramOffset(addr)] = value;
        return;
      case Region.OAM:
        this.oam[addr & OAM_MASK] = value;
        return;
      case Region.SRAM:
      case Region.SRAM_MIRROR:
        this.sram[addr & SRAM_MASK] = value;
        return;
      default:
        // BIOS, ROM and unmapped regions are read-only / ignored.
        return;
    }
  }

  private readBiosWord(addr: number): number {
    if (this.isPcInBios()) {
      const a = addr & ~3;
      this.lastBiosRead =
        (this.bios[a] | (this.bios[a + 1] << 8) | (this.bios[a + 2] << 16) | (this.bios[a + 3] << 24)) >>> 0;
    }
    return this.lastBiosRead;
  }

  private readRom8(addr: number): number {
    const offset = addr & ROM_MASK;
    if (offset < this.rom.length) return this.rom[offset];
    // Out-of-bounds ROM reads return the halfword address bits (addr >> 1).
    const half = (offset >>> 1) & 0xffff;
    return (half >>> ((addr & 1) * 8)) & 0xff;
  }

  private isSram(addr: number): boolean {
    const region = addr >>> 24;
    return region === Region.SRAM || region === Region.SRAM_MIRROR;
  }

  private vramObjStart(): number {
    const bgMode = this.io.getRaw16(IoReg.DISPCNT) & Dispcnt.BG_MODE_MASK;
    return bgMode >= 3 ? VRAM_OBJ_START_BITMAP : VRAM_OBJ_START_TILED;
  }
}
