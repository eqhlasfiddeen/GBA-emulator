import { ROM_MAX_SIZE } from './memory_map';

export interface CartridgeHeader {
  title: string;
  gameCode: string;
  makerCode: string;
  version: number;
  headerChecksum: number;
  checksumValid: boolean;
}

const HEADER_TITLE = 0xa0;
const HEADER_GAME_CODE = 0xac;
const HEADER_MAKER_CODE = 0xb0;
const HEADER_VERSION = 0xbc;
const HEADER_CHECKSUM = 0xbd;
const HEADER_END = 0xc0;

function readAscii(data: Uint8Array, start: number, length: number): string {
  let out = '';
  for (let i = start; i < start + length; i++) {
    const c = data[i];
    if (c === 0) break;
    out += String.fromCharCode(c);
  }
  return out.trim();
}

/** Complement checksum over header bytes 0xA0-0xBC, as verified by the BIOS. */
export function computeHeaderChecksum(rom: Uint8Array): number {
  let chk = 0;
  for (let i = HEADER_TITLE; i < HEADER_CHECKSUM; i++) chk -= rom[i];
  return (chk - 0x19) & 0xff;
}

export function parseCartridgeHeader(rom: Uint8Array): CartridgeHeader {
  if (rom.length < HEADER_END) {
    throw new Error(`ROM too small to contain a header: ${rom.length} bytes`);
  }
  if (rom.length > ROM_MAX_SIZE) {
    throw new Error(`ROM too large: ${rom.length} bytes (max ${ROM_MAX_SIZE})`);
  }
  const headerChecksum = rom[HEADER_CHECKSUM];
  return {
    title: readAscii(rom, HEADER_TITLE, 12),
    gameCode: readAscii(rom, HEADER_GAME_CODE, 4),
    makerCode: readAscii(rom, HEADER_MAKER_CODE, 2),
    version: rom[HEADER_VERSION],
    headerChecksum,
    checksumValid: computeHeaderChecksum(rom) === headerChecksum,
  };
}
