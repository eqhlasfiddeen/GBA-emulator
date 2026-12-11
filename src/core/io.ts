import { IO_SIZE } from './memory_map';

/** Offsets of I/O registers relative to 0x04000000. */
export const IoReg = {
  DISPCNT: 0x000,
  DISPSTAT: 0x004,
  VCOUNT: 0x006,
  KEYINPUT: 0x130,
  KEYCNT: 0x132,
  IE: 0x200,
  IF: 0x202,
  WAITCNT: 0x204,
  IME: 0x208,
  POSTFLG: 0x300,
  HALTCNT: 0x301,
} as const;

/** DISPCNT bit fields. */
export const Dispcnt = {
  BG_MODE_MASK: 0x0007,
} as const;

/** DISPSTAT: bits 0-2 (VBlank, HBlank, VCount flags) are read-only to the CPU. */
const DISPSTAT_READONLY_MASK = 0x07;

/** All 10 buttons released (KEYINPUT is active-low). */
const KEYINPUT_ALL_RELEASED = 0x03ff;

/**
 * Raw I/O register file (0x04000000-0x040003FF).
 *
 * CPU-side accesses go through read8/write8, which enforce read-only bits
 * and write-1-to-clear semantics. Hardware components (PPU, timers, input)
 * use the *Raw* accessors to update register state directly.
 */
export class IoRegisters {
  private readonly regs = new Uint8Array(IO_SIZE);

  constructor() {
    this.reset();
  }

  reset(): void {
    this.regs.fill(0);
    this.setRaw16(IoReg.KEYINPUT, KEYINPUT_ALL_RELEASED);
  }

  // ---- CPU-side access ----

  read8(offset: number): number {
    return this.regs[offset & (IO_SIZE - 1)];
  }

  write8(offset: number, value: number): void {
    offset &= IO_SIZE - 1;
    value &= 0xff;

    switch (offset) {
      // IF: writing 1 acknowledges (clears) the interrupt flag.
      case IoReg.IF:
      case IoReg.IF + 1:
        this.regs[offset] &= ~value;
        return;

      // Read-only registers.
      case IoReg.VCOUNT:
      case IoReg.VCOUNT + 1:
      case IoReg.KEYINPUT:
      case IoReg.KEYINPUT + 1:
        return;

      case IoReg.DISPSTAT:
        this.regs[offset] =
          (this.regs[offset] & DISPSTAT_READONLY_MASK) | (value & ~DISPSTAT_READONLY_MASK);
        return;
    }

    this.regs[offset] = value;
  }

  // ---- Hardware-side access (bypasses CPU write restrictions) ----

  getRaw16(offset: number): number {
    return this.regs[offset] | (this.regs[offset + 1] << 8);
  }

  setRaw16(offset: number, value: number): void {
    this.regs[offset] = value & 0xff;
    this.regs[offset + 1] = (value >>> 8) & 0xff;
  }

  /** Raise an interrupt request by setting a bit in IF. */
  requestInterrupt(bit: number): void {
    this.setRaw16(IoReg.IF, this.getRaw16(IoReg.IF) | (1 << bit));
  }
}
