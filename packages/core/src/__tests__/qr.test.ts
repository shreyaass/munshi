import { describe, expect, it } from 'vitest';
import { buildConnectLinks } from '../connect.js';
import { generateQrMatrix, renderQrSvg } from '../qr.js';

function readFinderAt(modules: boolean[][], row: number, col: number): boolean {
  for (let dr = 0; dr < 7; dr++) {
    for (let dc = 0; dc < 7; dc++) {
      const expected =
        dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
      if (modules[row + dr][col + dc] !== expected) return false;
    }
  }
  return true;
}

describe('qr encoder', () => {
  it('encodes short strings in Version 1 (21x21) with valid finders, timing, and dark module', () => {
    const qr = generateQrMatrix('HELLO WORLD');
    expect(qr.version).toBe(1);
    expect(qr.size).toBe(21);
    expect(readFinderAt(qr.modules, 0, 0)).toBe(true);
    expect(readFinderAt(qr.modules, 0, qr.size - 7)).toBe(true);
    expect(readFinderAt(qr.modules, qr.size - 7, 0)).toBe(true);
    // Dark module at (4*V + 9, 8) -> (13, 8)
    expect(qr.modules[13][8]).toBe(true);
    // Top-left & split format strips match ISO 18004 positions
    for (let i = 0; i <= 5; i++) expect(qr.modules[qr.size - 1 - i][8]).toBe(qr.modules[8][i]);
    expect(qr.modules[qr.size - 7][8]).toBe(qr.modules[8][7]);
    expect(qr.modules[8][qr.size - 8]).toBe(qr.modules[8][8]);
    expect(qr.modules[8][qr.size - 7]).toBe(qr.modules[7][8]);
    for (let i = 9; i < 15; i++) expect(qr.modules[8][qr.size - 15 + i]).toBe(qr.modules[14 - i][8]);
    // Alternating timing pattern on row 6 / col 6
    expect(qr.modules[6][8]).toBe(true);
    expect(qr.modules[6][9]).toBe(false);
    expect(qr.modules[6][10]).toBe(true);
  });

  it('encodes typical Munshi 1-tap connect URLs cleanly as a crisp SVG', () => {
    const links = buildConnectLinks(
      'https://script.google.com/macros/s/AKfycbz9xQwErTyUiOpAsDfGhJkLzXcVbNm1234567890_AbC/exec',
      'aB3cD4eF5gH6iJ7kL8mN9oP0qR1sT2uV3wX4yZ5aB6c',
    )!;
    const qr = generateQrMatrix(links.webUrl);
    expect(qr.version).toBeGreaterThanOrEqual(7);
    expect(qr.version).toBeLessThanOrEqual(9);
    const svg = renderQrSvg(links.webUrl, 168);
    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg).toContain('width="168"');
    expect(svg).toContain('fill="#14171B"');
  });
});
