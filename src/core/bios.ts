import { BIOS_SIZE } from './memory_map';

/**
 * Minimal replacement BIOS, used when no official BIOS dump is provided.
 *
 * It contains only the exception vector table, a jump to the cartridge
 * entry point, and the standard IRQ dispatcher (which calls the user handler
 * stored at 0x03FFFFFC, mirrored to 0x03007FFC). SWI calls will be handled
 * with high-level emulation (HLE) in the CPU core.
 */
const STUB_BIOS_PROGRAM: readonly number[] = [
  /* 0x00 Reset           */ 0xe59ff018, // ldr pc, [pc, #0x18]   ; -> literal at 0x20
  /* 0x04 Undefined       */ 0xeafffffe, // b .
  /* 0x08 SWI             */ 0xe1b0f00e, // movs pc, lr           ; HLE intercepts SWIs
  /* 0x0C Prefetch abort  */ 0xeafffffe, // b .
  /* 0x10 Data abort      */ 0xeafffffe, // b .
  /* 0x14 Reserved        */ 0xeafffffe, // b .
  /* 0x18 IRQ             */ 0xea000001, // b irq_handler         ; -> 0x24
  /* 0x1C FIQ             */ 0xe25ef004, // subs pc, lr, #4
  /* 0x20 literal         */ 0x08000000, // cartridge entry point
  /* 0x24 irq_handler     */ 0xe92d500f, // stmfd sp!, {r0-r3, r12, lr}
  /* 0x28                 */ 0xe3a00301, // mov r0, #0x04000000
  /* 0x2C                 */ 0xe28fe000, // add lr, pc, #0
  /* 0x30                 */ 0xe510f004, // ldr pc, [r0, #-4]     ; user IRQ handler
  /* 0x34                 */ 0xe8bd500f, // ldmfd sp!, {r0-r3, r12, lr}
  /* 0x38                 */ 0xe25ef004, // subs pc, lr, #4
];

export function createStubBios(): Uint8Array {
  const bios = new Uint8Array(BIOS_SIZE);
  const view = new DataView(bios.buffer);
  STUB_BIOS_PROGRAM.forEach((word, i) => view.setUint32(i * 4, word, true));
  return bios;
}
