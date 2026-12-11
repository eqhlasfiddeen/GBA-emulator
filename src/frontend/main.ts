import { Gba } from '../core/gba';
import { Display, drawTestPattern } from './display';

const gba = new Gba();
const display = new Display(document.querySelector<HTMLCanvasElement>('#screen')!);
const statusEl = document.querySelector<HTMLDListElement>('#status')!;
const memoryEl = document.querySelector<HTMLPreElement>('#memory')!;

const hex = (value: number, digits: number) => value.toString(16).toUpperCase().padStart(digits, '0');

function hexDump(start: number, length: number): string {
  const lines: string[] = [];
  for (let row = 0; row < length; row += 16) {
    const addr = start + row;
    const bytes: string[] = [];
    let ascii = '';
    for (let i = 0; i < 16; i++) {
      const b = gba.bus.read8(addr + i);
      bytes.push(hex(b, 2));
      ascii += b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.';
    }
    lines.push(`${hex(addr, 8)}  ${bytes.join(' ')}  ${ascii}`);
  }
  return lines.join('\n');
}

function render(): void {
  const header = gba.cartridgeHeader;
  const rows: [string, string][] = [
    ['BIOS', gba.hasOfficialBios ? 'User-provided' : 'Built-in replacement (HLE)'],
    ['ROM', header ? `${(gba.bus.romSize / 1024).toFixed(0)} KB` : 'None loaded'],
  ];
  if (header) {
    rows.push(
      ['Title', header.title || '(empty)'],
      ['Game code', header.gameCode],
      ['Maker', header.makerCode],
      ['Version', String(header.version)],
      ['Header checksum', `0x${hex(header.headerChecksum, 2)} ${header.checksumValid ? '✔ valid' : '✘ invalid'}`],
    );
  }
  statusEl.replaceChildren(
    ...rows.flatMap(([k, v]) => {
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      return [dt, dd];
    }),
  );

  memoryEl.textContent = header
    ? `Cartridge header (0x080000A0):\n${hexDump(0x080000a0, 32)}`
    : `BIOS vectors (0x00000000):\n${hexDump(0x00000000, 64)}`;
}

async function readFile(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

async function loadRom(file: File): Promise<void> {
  try {
    gba.loadRom(await readFile(file));
  } catch (err) {
    alert(`Failed to load ROM: ${(err as Error).message}`);
  }
  render();
}

document.querySelector<HTMLInputElement>('#rom-input')!.addEventListener('change', (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (file) void loadRom(file);
});

document.querySelector<HTMLInputElement>('#bios-input')!.addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    gba.loadBios(await readFile(file));
  } catch (err) {
    alert(`Failed to load BIOS: ${(err as Error).message}`);
  }
  render();
});

window.addEventListener('dragover', (e) => {
  e.preventDefault();
  document.body.classList.add('dragging');
});
window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
window.addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('dragging');
  const file = e.dataTransfer?.files[0];
  if (file) void loadRom(file);
});

drawTestPattern(gba.framebuffer);
display.present(gba.framebuffer);
render();
