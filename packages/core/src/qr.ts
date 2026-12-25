/**
 * Lightweight zero-dependency QR Code matrix & SVG encoder (ISO/IEC 18004).
 * Byte mode, Error Correction Level L, Versions 1..15 (up to 520 UTF-8 bytes).
 * Kept self-contained so both Munshi app dialogs and embedded Apps Script popups work offline.
 */

export interface QrMatrix {
  version: number;
  size: number;
  modules: boolean[][];
}

// Total data codewords & ECC codewords per block for Level L (Versions 1..15)
// Tuple: [totalDataBytes, ecBytesPerBlock, numGroup1Blocks, group1DataBytes, numGroup2Blocks, group2DataBytes]
const LEVEL_L_SPECS: readonly [number, number, number, number, number, number][] = [
  [0, 0, 0, 0, 0, 0], // placeholder 0
  [19, 7, 1, 19, 0, 0], // V1  (21x21)
  [34, 10, 1, 34, 0, 0], // V2  (25x25)
  [55, 15, 1, 55, 0, 0], // V3  (29x29)
  [80, 20, 1, 80, 0, 0], // V4  (33x33)
  [108, 26, 1, 108, 0, 0], // V5  (37x37)
  [136, 18, 2, 68, 0, 0], // V6  (41x41)
  [156, 20, 2, 78, 0, 0], // V7  (45x45)
  [194, 24, 2, 97, 0, 0], // V8  (49x49)
  [232, 30, 2, 116, 0, 0], // V9  (53x53)
  [274, 18, 2, 68, 2, 69], // V10 (57x57)
  [324, 20, 4, 81, 0, 0], // V11 (61x61)
  [370, 24, 2, 92, 2, 93], // V12 (65x65)
  [428, 26, 4, 107, 0, 0], // V13 (69x69)
  [461, 30, 3, 115, 1, 116], // V14 (73x73)
  [523, 22, 5, 87, 1, 88], // V15 (77x77)
];

const ALIGNMENT_POSITIONS: readonly number[][] = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
];

// GF(256) with primitive polynomial 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

function utf8Bytes(text: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text);
  }
  const encoded = unescape(encodeURIComponent(text));
  const out = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i++) out[i] = encoded.charCodeAt(i);
  return out;
}

function chooseVersion(byteLen: number): number {
  for (let v = 1; v < LEVEL_L_SPECS.length; v++) {
    const countBits = v <= 9 ? 8 : 16;
    const overheadBits = 4 + countBits;
    const maxBytes = Math.floor((LEVEL_L_SPECS[v][0] * 8 - overheadBits) / 8);
    if (byteLen <= maxBytes) return v;
  }
  throw new Error(`QR payload too long (${byteLen} bytes > 520 max)`);
}

function buildCodewords(bytes: Uint8Array, version: number): Uint8Array {
  const [totalData, ecLen, g1Blocks, g1Data, g2Blocks, g2Data] = LEVEL_L_SPECS[version];
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  // Byte mode indicator (0100) + character count
  pushBits(0b0100, 4);
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

  const capBits = totalData * 8;
  const term = Math.min(4, capBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(totalData);
  let byteIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    data[byteIdx++] = b;
  }
  let padToggle = 0;
  while (byteIdx < totalData) {
    data[byteIdx++] = padToggle === 0 ? 0xec : 0x11;
    padToggle ^= 1;
  }

  const blocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  let offset = 0;
  for (let i = 0; i < g1Blocks; i++) {
    const slice = data.subarray(offset, offset + g1Data);
    blocks.push(slice);
    eccBlocks.push(rsRemainder(slice, ecLen));
    offset += g1Data;
  }
  for (let i = 0; i < g2Blocks; i++) {
    const slice = data.subarray(offset, offset + g2Data);
    blocks.push(slice);
    eccBlocks.push(rsRemainder(slice, ecLen));
    offset += g2Data;
  }

  const totalBlocks = blocks.length;
  const maxDataLen = Math.max(g1Data, g2Data);
  const out = new Uint8Array(totalData + totalBlocks * ecLen);
  let p = 0;
  for (let i = 0; i < maxDataLen; i++) {
    for (let b = 0; b < totalBlocks; b++) {
      if (i < blocks[b].length) out[p++] = blocks[b][i];
    }
  }
  for (let i = 0; i < ecLen; i++) {
    for (let b = 0; b < totalBlocks; b++) {
      out[p++] = eccBlocks[b][i];
    }
  }
  return out;
}

function drawFinder(grid: number[][], isFunc: boolean[][], row: number, col: number) {
  const size = grid.length;
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const dark =
        inBox &&
        (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
      grid[r][c] = dark ? 1 : 0;
      isFunc[r][c] = true;
    }
  }
}

function drawAlignment(grid: number[][], isFunc: boolean[][], row: number, col: number) {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
      grid[row + dr][col + dc] = dark ? 1 : 0;
      isFunc[row + dr][col + dc] = true;
    }
  }
}

function setupFunctionPatterns(version: number): { grid: number[][]; isFunc: boolean[][] } {
  const size = version * 4 + 17;
  const grid = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const isFunc = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0 ? 1 : 0;
    grid[6][i] = bit;
    grid[i][6] = bit;
    isFunc[6][i] = true;
    isFunc[i][6] = true;
  }

  // Finders + separators
  drawFinder(grid, isFunc, 0, 0);
  drawFinder(grid, isFunc, 0, size - 7);
  drawFinder(grid, isFunc, size - 7, 0);

  // Alignment patterns
  const pos = ALIGNMENT_POSITIONS[version];
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < pos.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) {
        continue;
      }
      drawAlignment(grid, isFunc, pos[i], pos[j]);
    }
  }

  // Dark module
  grid[size - 8][8] = 1;
  isFunc[size - 8][8] = true;

  // Reserve format info cells (set properly per mask later)
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFunc[8][i] = true;
      isFunc[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i++) {
    isFunc[8][i] = true;
    isFunc[i][8] = true;
  }

  // Version info (V >= 7)
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = (bits >>> i) & 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      grid[a][b] = bit;
      grid[b][a] = bit;
      isFunc[a][b] = true;
      isFunc[b][a] = true;
    }
  }

  return { grid, isFunc };
}

function drawCodewords(grid: number[][], isFunc: boolean[][], codewords: Uint8Array) {
  const size = grid.length;
  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const col = right - j;
        const upward = ((right + 1) & 2) === 0;
        const row = upward ? size - 1 - vert : vert;
        if (!isFunc[row][col] && bitIndex < totalBits) {
          const byte = codewords[bitIndex >>> 3];
          grid[row][col] = (byte >>> (7 - (bitIndex & 7))) & 1;
          bitIndex++;
        }
      }
    }
  }
}

function drawFormatBits(grid: number[][], mask: number) {
  const size = grid.length;
  // EC Level L = 01
  const data = (1 << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const bits = ((data << 10) | rem) ^ 0x5412;

  for (let i = 0; i <= 5; i++) grid[8][i] = (bits >>> i) & 1;
  grid[8][7] = (bits >>> 6) & 1;
  grid[8][8] = (bits >>> 7) & 1;
  grid[7][8] = (bits >>> 8) & 1;
  for (let i = 9; i < 15; i++) grid[14 - i][8] = (bits >>> i) & 1;

  for (let i = 0; i < 7; i++) grid[size - 1 - i][8] = (bits >>> i) & 1;
  for (let i = 7; i < 15; i++) grid[8][size - 15 + i] = (bits >>> i) & 1;
}

function applyMask(grid: number[][], isFunc: boolean[][], mask: number): number[][] {
  const size = grid.length;
  const out = grid.map((r) => r.slice());
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isFunc[r][c]) continue;
      let invert = false;
      switch (mask) {
        case 0: invert = (r + c) % 2 === 0; break;
        case 1: invert = r % 2 === 0; break;
        case 2: invert = c % 3 === 0; break;
        case 3: invert = (r + c) % 3 === 0; break;
        case 4: invert = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; break;
        case 5: invert = ((r * c) % 2) + ((r * c) % 3) === 0; break;
        case 6: invert = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0; break;
        case 7: invert = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0; break;
      }
      if (invert) out[r][c] ^= 1;
    }
  }
  drawFormatBits(out, mask);
  return out;
}

function penaltyScore(grid: number[][]): number {
  const size = grid.length;
  let score = 0;

  // Rule 1: adjacent runs >= 5
  for (let i = 0; i < size; i++) {
    let runH = 1;
    let runV = 1;
    for (let j = 1; j < size; j++) {
      if (grid[i][j] === grid[i][j - 1]) {
        runH++;
      } else {
        if (runH >= 5) score += 3 + (runH - 5);
        runH = 1;
      }
      if (grid[j][i] === grid[j - 1][i]) {
        runV++;
      } else {
        if (runV >= 5) score += 3 + (runV - 5);
        runV = 1;
      }
    }
    if (runH >= 5) score += 3 + (runH - 5);
    if (runV >= 5) score += 3 + (runV - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = grid[r][c];
      if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  // Rule 3: finder-like 1:1:3:1:1 patterns
  const matchFinder = (line: number[], idx: number): boolean =>
    line[idx] === 1 &&
    line[idx + 1] === 0 &&
    line[idx + 2] === 1 &&
    line[idx + 3] === 1 &&
    line[idx + 4] === 1 &&
    line[idx + 5] === 0 &&
    line[idx + 6] === 1;

  for (let i = 0; i < size; i++) {
    const row = grid[i];
    const col = grid.map((r) => r[i]);
    for (let j = 0; j <= size - 11; j++) {
      const rowA = row[j] === 0 && row[j + 1] === 0 && row[j + 2] === 0 && row[j + 3] === 0 && matchFinder(row, j + 4);
      const rowB = matchFinder(row, j) && row[j + 7] === 0 && row[j + 8] === 0 && row[j + 9] === 0 && row[j + 10] === 0;
      if (rowA || rowB) score += 40;

      const colA = col[j] === 0 && col[j + 1] === 0 && col[j + 2] === 0 && col[j + 3] === 0 && matchFinder(col, j + 4);
      const colB = matchFinder(col, j) && col[j + 7] === 0 && col[j + 8] === 0 && col[j + 9] === 0 && col[j + 10] === 0;
      if (colA || colB) score += 40;
    }
  }

  // Rule 4: dark ratio
  let dark = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) dark += grid[r][c];
  }
  const pct = (dark * 100) / (size * size);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  score += k * 10;
  return score;
}

/** Generates a standard QR matrix (EC Level L, Byte mode). */
export function generateQrMatrix(text: string): QrMatrix {
  const bytes = utf8Bytes(text);
  const version = chooseVersion(bytes.length);
  const codewords = buildCodewords(bytes, version);
  const { grid, isFunc } = setupFunctionPatterns(version);
  drawCodewords(grid, isFunc, codewords);

  let bestGrid = applyMask(grid, isFunc, 0);
  let bestScore = penaltyScore(bestGrid);
  for (let m = 1; m < 8; m++) {
    const candidate = applyMask(grid, isFunc, m);
    const s = penaltyScore(candidate);
    if (s < bestScore) {
      bestScore = s;
      bestGrid = candidate;
    }
  }

  return {
    version,
    size: bestGrid.length,
    modules: bestGrid.map((row) => row.map((cell) => cell === 1)),
  };
}

/** Renders a crisp SVG QR code with a 4-module white quiet zone. */
export function renderQrSvg(text: string, sizePx = 180): string {
  const { size, modules } = generateQrMatrix(text);
  const margin = 4;
  const vb = size + margin * 2;
  let path = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        path += `M${c + margin},${r + margin}h1v1h-1z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb} ${vb}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges"><rect width="${vb}" height="${vb}" fill="#ffffff"/><path d="${path}" fill="#14171B"/></svg>`;
}
