# GBA Architecture & Memory Map Reference

## 1. CPU Registers & Modes (ARM7TDMI)
The ARM7TDMI has 37 total 32-bit registers, banked across 6 operating modes (`User/System`, `FIQ`, `Supervisor`, `Abort`, `IRQ`, `Undefined`).

- **General Purpose:** `R0` – `R12` (Note: `R8`–`R12` are banked in FIQ mode).
- **Stack Pointer (SP):** `R13` (Banked per mode).
- **Link Register (LR):** `R14` (Stores return addresses on `BL` and exceptions; banked per mode).
- **Program Counter (PC):** `R15`
  - **CRITICAL PIPELINE QUIRK:** Due to the 3-stage pipeline, reading `R15` during execution returns `Current_Instruction_Address + 8` in ARM mode, and `Current_Instruction_Address + 4` in THUMB mode.
- **CPSR (Current Program Status Register):**
  - Bit 31: `N` (Negative/Sign)
  - Bit 30: `Z` (Zero)
  - Bit 29: `C` (Carry/Borrow/Extend)
  - Bit 28: `V` (Overflow)
  - Bit 7: `I` (IRQ Disable: 1 = Disabled)
  - Bit 6: `F` (FIQ Disable: 1 = Disabled)
  - Bit 5: `T` (State bit: 0 = ARM mode, 1 = THUMB mode)
  - Bits 0–4: `M[4:0]` (Processor Mode bits)

## 2. GBA Memory Map
All addresses are 32-bit, though only the lower 28 bits are decoded by the bus (bits 28–31 are ignored/mirrored).

| Start Address | End Address | Size | Bus Width | Description |
| :--- | :--- | :--- | :--- | :--- |
| `0x00000000` | `0x00003FFF` | 16 KB | 32-bit | **BIOS** (System ROM - Executable only; protected from reads when PC is outside BIOS) |
| `0x02000000` | `0x0203FFFF` | 256 KB | 16-bit | **EWRAM** (On-board Work RAM - Mirrored every 256 KB up to `0x02FFFFFF`) |
| `0x03000000` | `0x03007FFF` | 32 KB | 32-bit | **IWRAM** (On-chip Work RAM - Fast; Mirrored every 32 KB up to `0x03FFFFFF`) |
| `0x04000000` | `0x040003FE` | 1 KB | 16/32-bit | **I/O Registers** (LCD, Sound, DMA, Timers, Keypad, Interrupts) |
| `0x05000000` | `0x050003FF` | 1 KB | 16-bit | **Palette RAM** (512B BG Palette + 512B OBJ Palette; Mirrored up to `0x05FFFFFF`) |
| `0x06000000` | `0x06017FFF` | 96 KB | 16-bit | **VRAM** (Video RAM: 64KB BG + 32KB OBJ; Mirrored in 128KB chunks up to `0x06FFFFFF`) |
| `0x07000000` | `0x070003FF` | 1 KB | 32-bit | **OAM** (Object Attribute Memory - 128 sprites x 8 bytes; Mirrored up to `0x07FFFFFF`) |
| `0x08000000` | `0x09FFFFFF` | Max 32 MB | 16-bit | **Game Pak ROM** (Wait State 0) |
| `0x0A000000` | `0x0BFFFFFF` | Max 32 MB | 16-bit | **Game Pak ROM** (Wait State 1 - Mirror) |
| `0x0C000000` | `0x0DFFFFFF` | Max 32 MB | 16-bit | **Game Pak ROM** (Wait State 2 - Mirror) |
| `0x0E000000` | `0x0E00FFFF` | Max 64 KB | 8-bit | **Game Pak SRAM** (Save memory; byte-accessible only) |

## 3. PPU Frame Timing (Scanline Breakdown)
- **Total Scanlines per Frame:** 228 (`VCOUNT` 0 to 227)
  - Lines `0–159`: Visible Rendering (VDraw)
  - Lines `160–227`: Vertical Blank (VBlank)
- **Cycles per Scanline:** 1,232 CPU cycles
  - Cycles `0–959`: Horizontal Draw (HDraw - 240 pixels @ 4 cycles/pixel)
  - Cycles `960–1005`: HDraw-to-HBlank transition delay (46 cycles)
  - Cycles `1006–1231`: Horizontal Blank (HBlank - 226 cycles)

## 4. Key I/O Registers (`0x04000000` Base)
- `0x04000000` (`DISPCNT`): LCD Control (BG Mode, Display Frame Select, OBJ enable, Forced Blank).
- `0x04000004` (`DISPSTAT`): General LCD Status (VBlank/HBlank flags, VCount match, IRQ enables).
- `0x04000006` (`VCOUNT`): Current scanline (Read-only, 0–227).
- `0x04000130` (`KEYINPUT`): Key Status (Active-low: `0` = Pressed, `1` = Released).
- `0x04000200` (`IE`): Interrupt Enable Register.
- `0x04000202` (`IF`): Interrupt Request Flags (Acknowledge by writing `1` to the specific bit!).
- `0x04000208` (`IME`): Interrupt Master Enable (Global toggle).