# GBA Emulator Development Roadmap

Follow these phases sequentially. Do not start a new phase until the current phase passes its verification criteria.

## Phase 1: Project Skeleton & Memory Bus
- [ ] Set up project structure, build system, and basic window/frontend shell (e.g., SDL2, Winit/Pixels, or Canvas).
- [ ] Implement the `Bus` struct with byte (`u8`), halfword (`u16`), and word (`u32`) read/write methods.
- [ ] Implement memory mirroring for EWRAM, IWRAM, Palette, VRAM, and OAM.
- [ ] Implement ROM loading (up to 32MB) and BIOS loading (support both official 16KB BIOS and HLE/open-source replacement BIOS).
- **Verification:** Unit tests confirming unaligned reads (ARM rotation behavior) and memory mirror boundaries work accurately.

## Phase 2: ARM7TDMI CPU Core (ARM & THUMB)
- [ ] Implement CPU state (`R0–R15`, `CPSR`, `SPSR`, banked registers) and mode-switching logic.
- [ ] Implement pipeline emulation (fetching, decoding, and handling `PC` offsets properly on branches).
- [ ] Implement all **ARM** (32-bit) instruction formats:
  - Data Processing (`ADD`, `SUB`, `MOV`, `AND`, `ORR`, `CMP`, barrel shifter logic)
  - Multiply & Multiply-Accumulate (`MUL`, `MLA`, `UMULL`, `SMULL`)
  - Single & Block Data Transfer (`LDR`, `STR`, `LDM`, `STM`)
  - Branch & Branch with Link/Exchange (`B`, `BL`, `BX`)
  - PSR Transfer (`MRS`, `MSR`) & Software Interrupt (`SWI`)
- [ ] Implement all **THUMB** (16-bit) instruction formats (Formats 1–19).
- [ ] Implement Exception handling (Reset, SWI, IRQ) and Interrupt Controller (`IE`, `IF`, `IME`, `HALTCNT`).
- **Verification:** Pass `gba-tests` (specifically `arm.gba`, `thumb.gba`, `memory.gba`, and `bios.gba`).

## Phase 3: Timers, DMA, & Input
- [ ] Implement the 4 DMA channels (`DMA0`–`DMA3`) with source/dest increment modes, repeat bits, and Start Timing triggers.
- [ ] Implement the 4 Hardware Timers (`TM0`–`TM3`) with prescalers (1, 64, 256, 1024) and cascade mode.
- [ ] Hook up `KEYINPUT` (`0x04000130`) and `KEYCNT` (`0x04000132`) to keyboard/gamepad input.
- **Verification:** Run simple homebrew ROMs (like Tonc's input and DMA demos) that move data into VRAM/Palette RAM and respond to button presses.

## Phase 4: PPU (Graphics Pipeline)
- [ ] Implement scanline timing state machine (`HDraw` -> `HBlank` -> `VBlank`) updating `DISPSTAT` and `VCOUNT`, firing VBlank/HBlank IRQs.
- [ ] Implement Bitmap Modes (Mode 3: 240x160 15-bit direct color; Mode 4: 240x160 8-bit paletted double-buffered; Mode 5: 160x128).
- [ ] Implement Tiled Background Modes (Mode 0: 4 regular tiled BGs; Mode 1 & 2: Affine/Rotation-Scaling BGs).
- [ ] Implement Sprite (OBJ) rendering (OAM parsing, 4bpp/8bpp tiles, flipping, priorities, and affine sprites).
- [ ] Implement Special Effects: Windowing (`WIN0`, `WIN1`, `OBJWIN`), Color Blending (`BLDCNT`, `BLDALPHA`, `BLDY`), and Mosaic.
- **Verification:** Boot commercial games to title screens and in-game rendering without graphical corruption.

## Phase 5: APU (Audio) & Save Types
- [ ] Implement Direct Sound FIFO buffers (Channels A & B) triggered by Timer 0/1 overflows and DMA 1/2.
- [ ] Implement legacy DMG channels (Pulse 1, Pulse 2, Wave, Noise) and mix them with Direct Sound into an audio ring buffer.
- [ ] Implement Cartridge Save Type auto-detection and persistence (`SRAM`, `Flash 64K/128K`, `EEPROM`).
- **Verification:** Play commercial games with synchronized audio and working save/load functionality.