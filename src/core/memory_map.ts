/**
 * GBA memory map constants.
 * See context/gba_hardware_memory_map.md for the reference table.
 *
 * The region is selected by bits 24-31 of the address. Anything at
 * 0x10000000 and above is unmapped (open bus), matching real hardware.
 */

export const Region = {
  BIOS: 0x00,
  EWRAM: 0x02,
  IWRAM: 0x03,
  IO: 0x04,
  PALETTE: 0x05,
  VRAM: 0x06,
  OAM: 0x07,
  ROM_WS0_LO: 0x08,
  ROM_WS0_HI: 0x09,
  ROM_WS1_LO: 0x0a,
  ROM_WS1_HI: 0x0b,
  ROM_WS2_LO: 0x0c,
  ROM_WS2_HI: 0x0d,
  SRAM: 0x0e,
  SRAM_MIRROR: 0x0f,
} as const;

export const BIOS_SIZE = 0x4000; // 16 KB
export const EWRAM_SIZE = 0x40000; // 256 KB
export const IWRAM_SIZE = 0x8000; // 32 KB
export const IO_SIZE = 0x400; // 1 KB
export const PALETTE_SIZE = 0x400; // 1 KB
export const VRAM_SIZE = 0x18000; // 96 KB
export const OAM_SIZE = 0x400; // 1 KB
export const ROM_MAX_SIZE = 0x2000000; // 32 MB
export const SRAM_SIZE = 0x10000; // 64 KB

/** Masks applied to the address to implement mirroring. */
export const EWRAM_MASK = EWRAM_SIZE - 1;
export const IWRAM_MASK = IWRAM_SIZE - 1;
export const PALETTE_MASK = PALETTE_SIZE - 1;
export const OAM_MASK = OAM_SIZE - 1;
export const ROM_MASK = ROM_MAX_SIZE - 1;
export const SRAM_MASK = SRAM_SIZE - 1;

/** VRAM is mirrored in 128 KB blocks; 0x18000-0x1FFFF mirrors 0x10000-0x17FFF. */
export const VRAM_MIRROR_MASK = 0x1ffff;

/** Start of the OBJ (sprite) area of VRAM, which depends on the BG mode. */
export const VRAM_OBJ_START_TILED = 0x10000;
export const VRAM_OBJ_START_BITMAP = 0x14000;

/** Map an address in the VRAM region to an offset into the 96 KB VRAM array. */
export function vramOffset(addr: number): number {
  let offset = addr & VRAM_MIRROR_MASK;
  if (offset >= VRAM_SIZE) offset -= 0x8000;
  return offset;
}
