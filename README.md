# GBA Emulator

A Game Boy Advance emulator written in TypeScript and rendered with HTML Canvas.

## Getting started

```bash
npm install
npm run dev     # start the dev server, then open the printed localhost URL
npm test        # run unit tests
npm run build   # typecheck + production build
```

No official BIOS is needed; a small built-in replacement BIOS is used by default
(SWI calls will be emulated at a high level). You can optionally load your own
`gba_bios.bin` from the UI.

## Layout

```
src/core/       Emulator core (no DOM dependencies)
  memory_map.ts   Region constants and mirroring helpers
  bus.ts          Memory bus / MMU
  io.ts           I/O register file
  cartridge.ts    ROM header parsing
  bios.ts         Built-in replacement BIOS
  gba.ts          Top-level emulator
src/frontend/   Browser shell (canvas, file loading)
tests/          Vitest unit tests
context/        Hardware reference and development roadmap
```

## Progress

See [context/development_roadmap.md](context/development_roadmap.md).
Phase 1 (project skeleton and memory bus) is done; Phase 2 (ARM7TDMI CPU) is next.
