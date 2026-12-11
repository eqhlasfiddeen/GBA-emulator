import { describe, expect, it } from 'vitest';
import { createStubBios } from '../src/core/bios';
import { computeHeaderChecksum, parseCartridgeHeader } from '../src/core/cartridge';
import { Gba } from '../src/core/gba';

function makeRom(title: string, gameCode: string, maker: string): Uint8Array {
  const rom = new Uint8Array(0x200);
  const put = (offset: number, s: string) => [...s].forEach((c, i) => (rom[offset + i] = c.charCodeAt(0)));
  put(0xa0, title);
  put(0xac, gameCode);
  put(0xb0, maker);
  rom[0xb2] = 0x96; // fixed value
  rom[0xbd] = computeHeaderChecksum(rom);
  return rom;
}

describe('cartridge header', () => {
  it('parses title, game code and maker code', () => {
    const header = parseCartridgeHeader(makeRom('TESTGAME', 'ATST', '01'));
    expect(header.title).toBe('TESTGAME');
    expect(header.gameCode).toBe('ATST');
    expect(header.makerCode).toBe('01');
    expect(header.checksumValid).toBe(true);
  });

  it('detects an invalid header checksum', () => {
    const rom = makeRom('TESTGAME', 'ATST', '01');
    rom[0xbd] ^= 0xff;
    expect(parseCartridgeHeader(rom).checksumValid).toBe(false);
  });

  it('rejects files too small to contain a header', () => {
    expect(() => parseCartridgeHeader(new Uint8Array(0x10))).toThrow();
  });
});

describe('replacement BIOS', () => {
  it('jumps from the reset vector to the cartridge entry point', () => {
    const bios = new DataView(createStubBios().buffer);
    expect(bios.getUint32(0x00, true)).toBe(0xe59ff018); // ldr pc, [pc, #0x18]
    expect(bios.getUint32(0x00 + 8 + 0x18, true)).toBe(0x08000000);
  });

  it('is loaded by default and readable through the bus', () => {
    const gba = new Gba();
    expect(gba.hasOfficialBios).toBe(false);
    expect(gba.bus.read32(0x00000018)).toBe(0xea000001); // IRQ vector
  });
});

describe('Gba ROM loading', () => {
  it('maps the ROM at 0x08000000 and exposes the header', () => {
    const gba = new Gba();
    const header = gba.loadRom(makeRom('HELLO', 'AHLO', '01'));
    expect(header.title).toBe('HELLO');
    expect(gba.bus.read8(0x080000a0)).toBe('H'.charCodeAt(0));
  });
});
