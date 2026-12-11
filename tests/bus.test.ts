import { beforeEach, describe, expect, it } from 'vitest';
import { Bus } from '../src/core/bus';
import { IoReg } from '../src/core/io';
import { ROM_MAX_SIZE } from '../src/core/memory_map';

let bus: Bus;

beforeEach(() => {
  bus = new Bus();
});

describe('little-endian access', () => {
  it('composes halfwords and words from bytes', () => {
    bus.write32(0x02000000, 0x11223344);
    expect(bus.read8(0x02000000)).toBe(0x44);
    expect(bus.read8(0x02000003)).toBe(0x11);
    expect(bus.read16(0x02000000)).toBe(0x3344);
    expect(bus.read16(0x02000002)).toBe(0x1122);
    expect(bus.read32(0x02000000)).toBe(0x11223344);
  });

  it('returns unsigned 32-bit values', () => {
    bus.write32(0x03000000, 0xdeadbeef);
    expect(bus.read32(0x03000000)).toBe(0xdeadbeef);
  });
});

describe('alignment and ARM rotation', () => {
  beforeEach(() => bus.write32(0x02000000, 0x11223344));

  it('force-aligns misaligned halfword and word reads', () => {
    expect(bus.read16(0x02000001)).toBe(0x3344);
    expect(bus.read32(0x02000001)).toBe(0x11223344);
    expect(bus.read32(0x02000003)).toBe(0x11223344);
  });

  it('rotates misaligned LDR results right by 8 * (addr & 3)', () => {
    expect(bus.readWordRotated(0x02000000)).toBe(0x11223344);
    expect(bus.readWordRotated(0x02000001)).toBe(0x44112233);
    expect(bus.readWordRotated(0x02000002)).toBe(0x33441122);
    expect(bus.readWordRotated(0x02000003)).toBe(0x22334411);
  });

  it('rotates misaligned LDRH results right by 8', () => {
    expect(bus.readHalfRotated(0x02000000)).toBe(0x3344);
    expect(bus.readHalfRotated(0x02000001)).toBe(0x44000033);
  });

  it('force-aligns misaligned writes', () => {
    bus.write32(0x02000103, 0xaabbccdd);
    expect(bus.read32(0x02000100)).toBe(0xaabbccdd);
    bus.write16(0x02000201, 0x1234);
    expect(bus.read16(0x02000200)).toBe(0x1234);
  });
});

describe('memory mirroring', () => {
  it('mirrors EWRAM every 256 KB', () => {
    bus.write32(0x02000000, 0xcafebabe);
    expect(bus.read32(0x02040000)).toBe(0xcafebabe);
    expect(bus.read32(0x02fc0000)).toBe(0xcafebabe);
    bus.write32(0x0203fffc, 0x12345678);
    expect(bus.read32(0x02fffffc)).toBe(0x12345678);
  });

  it('mirrors IWRAM every 32 KB (0x03FFFFFC -> 0x03007FFC)', () => {
    bus.write32(0x03fffffc, 0x03001234);
    expect(bus.read32(0x03007ffc)).toBe(0x03001234);
    expect(bus.read32(0x03ff7ffc)).toBe(0x03001234);
  });

  it('mirrors palette RAM every 1 KB', () => {
    bus.write16(0x05000000, 0x7fff);
    expect(bus.read16(0x05000400)).toBe(0x7fff);
    expect(bus.read16(0x05fffc00)).toBe(0x7fff);
  });

  it('mirrors OAM every 1 KB', () => {
    bus.write32(0x07000000, 0x01020304);
    expect(bus.read32(0x07000400)).toBe(0x01020304);
  });

  it('mirrors VRAM in 128 KB blocks with 0x18000-0x1FFFF mapping to 0x10000-0x17FFF', () => {
    bus.write16(0x06000000, 0x1111);
    bus.write16(0x06010000, 0x2222);
    bus.write16(0x06017ffe, 0x3333);
    expect(bus.read16(0x06020000)).toBe(0x1111);
    expect(bus.read16(0x06018000)).toBe(0x2222);
    expect(bus.read16(0x0601fffe)).toBe(0x3333);
    expect(bus.read16(0x06038000)).toBe(0x2222);
  });
});

describe('8-bit write quirks', () => {
  it('duplicates byte writes across the palette halfword', () => {
    bus.write8(0x05000001, 0xab);
    expect(bus.read16(0x05000000)).toBe(0xabab);
  });

  it('ignores byte writes to OAM', () => {
    bus.write16(0x07000000, 0x1234);
    bus.write8(0x07000000, 0xff);
    expect(bus.read16(0x07000000)).toBe(0x1234);
  });

  it('duplicates byte writes to BG VRAM and ignores OBJ VRAM (tiled modes)', () => {
    bus.write8(0x06000003, 0x5a);
    expect(bus.read16(0x06000002)).toBe(0x5a5a);
    bus.write8(0x06010000, 0x77);
    expect(bus.read16(0x06010000)).toBe(0x0000);
  });

  it('extends the BG VRAM area to 0x14000 in bitmap modes', () => {
    bus.write8(0x06012000, 0x77);
    expect(bus.read16(0x06012000)).toBe(0x0000);
    bus.write16(0x04000000 + IoReg.DISPCNT, 0x0003); // mode 3
    bus.write8(0x06012000, 0x77);
    expect(bus.read16(0x06012000)).toBe(0x7777);
    bus.write8(0x06014000, 0x77);
    expect(bus.read16(0x06014000)).toBe(0x0000);
  });
});

describe('Game Pak ROM', () => {
  const rom = new Uint8Array([0x00, 0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77]);

  beforeEach(() => bus.loadRom(rom));

  it('is readable from all three wait-state mirrors', () => {
    for (const base of [0x08000000, 0x0a000000, 0x0c000000]) {
      expect(bus.read32(base)).toBe(0x33221100);
      expect(bus.read16(base + 4)).toBe(0x5544);
    }
    expect(bus.read8(0x09000000)).toBe((0x01000000 >>> 1) & 0xff); // beyond ROM -> open bus
  });

  it('returns (addr >> 1) for reads past the end of the ROM', () => {
    expect(bus.read16(0x08000008)).toBe(0x0004);
    expect(bus.read16(0x0800fffe)).toBe(0x7fff);
    expect(bus.read32(0x08000010)).toBe(0x00090008);
  });

  it('ignores writes', () => {
    bus.write32(0x08000000, 0xffffffff);
    expect(bus.read32(0x08000000)).toBe(0x33221100);
  });

  it('rejects ROMs larger than 32 MB', () => {
    expect(() => bus.loadRom(new Uint8Array(ROM_MAX_SIZE + 1))).toThrow();
  });
});

describe('Game Pak SRAM (8-bit bus)', () => {
  it('mirrors bytes across halfword and word reads', () => {
    bus.write8(0x0e000000, 0x42);
    expect(bus.read16(0x0e000000)).toBe(0x4242);
    expect(bus.read32(0x0e000000)).toBe(0x42424242);
  });

  it('stores only the addressed byte of wider writes', () => {
    bus.write16(0x0e000001, 0xaabb);
    expect(bus.read8(0x0e000001)).toBe(0xaa);
    bus.write32(0x0e000002, 0x11223344);
    expect(bus.read8(0x0e000002)).toBe(0x22);
  });

  it('mirrors every 64 KB', () => {
    bus.write8(0x0e000010, 0x99);
    expect(bus.read8(0x0e010010)).toBe(0x99);
    expect(bus.read8(0x0f000010)).toBe(0x99);
  });
});

describe('BIOS', () => {
  beforeEach(() => bus.loadBios(new Uint8Array([0x78, 0x56, 0x34, 0x12, 0xef, 0xbe, 0xad, 0xde])));

  it('is readable while PC is inside the BIOS', () => {
    expect(bus.read32(0x00000000)).toBe(0x12345678);
    expect(bus.read16(0x00000006)).toBe(0xdead);
  });

  it('returns the last fetched BIOS word when PC is outside the BIOS', () => {
    bus.read32(0x00000004);
    bus.isPcInBios = () => false;
    expect(bus.read32(0x00000000)).toBe(0xdeadbeef);
  });

  it('is not writable', () => {
    bus.write32(0x00000000, 0);
    expect(bus.read32(0x00000000)).toBe(0x12345678);
  });

  it('rejects images larger than 16 KB', () => {
    expect(() => bus.loadBios(new Uint8Array(0x4001))).toThrow();
  });
});

describe('open bus', () => {
  it('returns the open-bus value for unmapped regions', () => {
    bus.openBus = 0xe3a00000;
    expect(bus.read32(0x01000000)).toBe(0xe3a00000);
    expect(bus.read32(0x10000000)).toBe(0xe3a00000);
    expect(bus.read16(0x00004002)).toBe(0xe3a0);
    expect(bus.read32(0x04000400)).toBe(0xe3a00000);
  });
});

describe('I/O registers', () => {
  it('initialises KEYINPUT to all buttons released and makes it read-only', () => {
    expect(bus.read16(0x04000130)).toBe(0x03ff);
    bus.write16(0x04000130, 0);
    expect(bus.read16(0x04000130)).toBe(0x03ff);
  });

  it('acknowledges IF bits by writing 1', () => {
    bus.io.requestInterrupt(0);
    bus.io.requestInterrupt(3);
    expect(bus.read16(0x04000202)).toBe(0b1001);
    bus.write16(0x04000202, 0b0001);
    expect(bus.read16(0x04000202)).toBe(0b1000);
  });

  it('protects the read-only DISPSTAT status bits', () => {
    bus.io.setRaw16(IoReg.DISPSTAT, 0x0001);
    bus.write16(0x04000004, 0xff38);
    expect(bus.read16(0x04000004)).toBe(0xff39);
  });

  it('stores ordinary registers', () => {
    bus.write16(0x04000000, 0x0403);
    expect(bus.read16(0x04000000)).toBe(0x0403);
    bus.write32(0x04000200, 0x00000001); // IE=1, IF write of 0 clears nothing
    expect(bus.read16(0x04000200)).toBe(0x0001);
  });
});
