# Project Context: Game Boy Advance (GBA) Emulator

## 1. Project Overview
We are building a cycle-accurate (or scanline-accurate initially, scaling to cycle-accurate) Game Boy Advance (GBA) emulator. The goal is clean, modular, well-tested, and maintainable code that prioritizes readability and architectural accuracy before aggressive micro-optimization.

## 2. Core Hardware Specifications
- **CPU:** ARM7TDMI (32-bit RISC) running at 16.78 MHz ($2^{24}$ Hz).
  - Supports two instruction sets: **ARM** (32-bit opcodes) and **THUMB** (16-bit compressed opcodes).
  - Little-endian memory architecture.
  - 3-stage pipeline (Fetch, Decode, Execute).
- **Display (PPU):** 240x160 pixels, 15-bit RGB color (32,768 colors, RGB555 format).
  - Refresh rate: ~59.73 Hz (280,896 CPU cycles per frame).
  - 4 Background layers (Modes 0–5: Tiled, Affine/Rotation-Scaling, and Bitmap modes).
  - 128 Hardware Sprites (OBJ) with affine transformation support.
- **Audio (APU):** 
  - Legacy Game Boy (DMG) sound system: 2 Square wave channels, 1 Programmable Wave channel, 1 Noise channel.
  - GBA Direct Sound: 2 DMA-driven FIFO sound channels (Direct Sound A & B).
- **Memory & DMA:**
  - 4 DMA channels with specific priority and trigger modes (Immediate, VBlank, HBlank, Special/FIFO).
  - 4 Hardware Timers (16-bit, cascadable).

## 3. Agent Coding Guidelines & Architecture Rules
1. **Strict Separation of Concerns:** Keep CPU, Bus/MMU, PPU, APU, DMA, and Timers completely decoupled. Components should communicate exclusively through the `Bus` (Memory Management Unit) or explicit interrupt/event flags.
2. **Bitwise Clarity:** Use explicit bitmasking helpers or descriptive constants for hardware registers (e.g., `DISPCNT`, `IE`, `IF`, `CPSR`) rather than magic numbers.
3. **No Premature Optimization:** Implement clean, readable instruction decoding (e.g., lookup tables or structured bit-pattern matching) before attempting JIT compilation or unsafe memory hacks.
4. **Test-Driven Verification:** Every major subsystem (especially ARM/THUMB CPU instructions and ALU flags) must be verified against standard GBA test ROMs (e.g., `armwrestler.gba`, `gba-tests` by jsmolka, `tonc` demos) before moving to the next phase.
5. **Handle Open Bus & Mirroring:** Ensure memory reads to unmapped regions or mirrored RAM sections adhere to GBA hardware behavior rather than crashing with out-of-bounds errors.