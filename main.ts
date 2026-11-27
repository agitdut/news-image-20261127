// news-image-20261127 — one-page newspaper of Friday 27 November 2026.
// Node 22, standard library only, no network. Fully deterministic:
// two runs write byte-identical PNG files.
// Draws a 1024x1024 front page into a palette framebuffer with a
// hand-built 5x7 bitmap font, then encodes it as a palette PNG with a
// hand-written DEFLATE encoder (LZ77 + fixed Huffman, RFC 1951).
import * as fs from "node:fs";
import * as path from "node:path";

const W = 1024;
const H = 1024;

// ---------- palette ----------
const PAPER = 0;
const INK = 1;
const RED = 2;
const NAVY = 3;
const GREY = 4;
const RULE = 5;
const GOLD = 6;
const DARKRED = 7;
const TEAL = 8;
const PANEL = 9;

const PALETTE: Array<[number, number, number]> = [
  [246, 241, 227], // 0 paper cream
  [20, 20, 20], // 1 ink
  [176, 30, 30], // 2 red
  [31, 58, 110], // 3 navy
  [107, 107, 107], // 4 grey
  [214, 207, 188], // 5 light rule
  [199, 154, 46], // 6 gold
  [122, 18, 18], // 7 dark red
  [14, 94, 82], // 8 teal
  [233, 227, 209], // 9 pale panel
];

// ---------- framebuffer ----------
const fb = new Uint8Array(W * H); // starts as PAPER (index 0)

function px(x: number, y: number, c: number): void {
  if (x >= 0 && x < W && y >= 0 && y < H) fb[y * W + x] = c;
}

function fillRect(x: number, y: number, w: number, h: number, c: number): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    const base = yy * W;
    for (let xx = x0; xx < x1; xx++) fb[base + xx] = c;
  }
}

function hline(x: number, y: number, w: number, c: number, t = 1): void {
  fillRect(x, y, w, t, c);
}

function vline(x: number, y: number, h: number, c: number, t = 1): void {
  fillRect(x, y, t, h, c);
}

function rectBorder(x: number, y: number, w: number, h: number, t: number, c: number): void {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}

function fillCircle(cx: number, cy: number, r: number, c: number): void {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    fillRect(cx - dx, cy + dy, dx * 2 + 1, 1, c);
  }
}

// Bresenham line, 2 px thick.
function drawLine(x0: number, y0: number, x1: number, y1: number, c: number): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    fillRect(x - 1, y - 1, 2, 2, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

// ---------- 5x7 bitmap font (glyphs drawn from scratch) ----------
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#..##", "#.#.#", "##..#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "#.#..", "..#..", "..#..", "..#..", "#####"],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".##..", ".##..", ".#..."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  ";": [".....", ".##..", ".##..", ".....", ".##..", ".##..", ".#..."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  '"': [".#.#.", ".#.#.", ".....", ".....", ".....", ".....", "....."],
  "-": [".....", ".....", ".....", ".###.", ".....", ".....", "....."],
  "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
  ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "%": ["##..#", "##.#.", "...#.", "..#..", ".#...", "#.##.", "#..##"],
  "&": [".##..", "#..#.", "#..#.", ".#...", "#.#.#", "#..#.", ".##.#"],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
  $: ["..#..", ".####", "#.#..", ".###.", "..#.#", "####.", "..#.."],
  "#": [".#.#.", ".#.#.", "#####", ".#.#.", "#####", ".#.#.", ".#.#."],
  "*": [".....", ".#.#.", "..#..", "#####", "..#..", ".#.#.", "....."],
  "<": ["...#.", "..#..", ".#...", "#....", ".#...", "..#..", "...#."],
  ">": [".#...", "..#..", "...#.", "....#", "...#.", "..#..", ".#..."],
  _: [".....", ".....", ".....", ".....", ".....", ".....", "#####"],
  "@": [".###.", "#...#", "#.###", "#.#.#", "#.###", "#....", ".###."],
  "[": [".###.", ".#...", ".#...", ".#...", ".#...", ".#...", ".###."],
  "]": [".###.", "...#.", "...#.", "...#.", "...#.", "...#.", ".###."],
};

function glyphFor(ch: string): string[] {
  return FONT[ch] ?? FONT["?"];
}

function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale - scale;
}

function drawText(x: number, y: number, text: string, scale: number, color: number): void {
  const up = text.toUpperCase();
  for (let i = 0; i < up.length; i++) {
    const g = glyphFor(up[i]);
    const gx = x + i * 6 * scale;
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let c = 0; c < 5; c++) {
        if (row[c] === "#") fillRect(gx + c * scale, y + r * scale, scale, scale, color);
      }
    }
  }
}

function centerText(y: number, text: string, scale: number, color: number): void {
  drawText(Math.floor((W - textWidth(text, scale)) / 2), y, text, scale, color);
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur === "") {
      cur = w;
      continue;
    }
    if (cur.length + 1 + w.length <= maxChars) cur += " " + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------- content: Friday 27 November 2026 ----------
const LEAD_HEAD = ["DRONE STRIKE KILLS TWO IN KUWAIT", "IRAN DENIES ANY ROLE IN ATTACK"];
const LEAD_DECK =
  "TWO ITALIAN TECHNICIANS DIE AFTER DRONES HIT AN AIR-DEFENCE SITE IN KUWAIT. " +
  "ROME AND KUWAIT BLAME IRAN; TEHRAN DENIES ANY ROLE.";

interface Story {
  kicker: string;
  head: [string, string];
  deck: string;
}

const FEATURED: Story[] = [
  {
    kicker: "GAZA",
    head: ["HAMAS WEIGHS REPLY", "AFTER 10 KILLED"],
    deck: "ISRAEL STRIKE KILLS TEN IN GAZA.",
  },
  {
    kicker: "UNITED STATES",
    head: ["STORM WRECKS", "THANKSGIVING TRAVEL"],
    deck: "PARADE DELAYED; 500,000 HOMES DARK.",
  },
  {
    kicker: "SPAIN",
    head: ["TANKER CAPSIZES", "OFF IBIZA; ONE DEAD"],
    deck: "7,000-TONNE DIESEL TANKER OVERTURNS.",
  },
  {
    kicker: "BRITAIN",
    head: ["UK MIGRATION AT", "LOWEST SINCE 1997"],
    deck: "NET MIGRATION FALLS TO 1997 LOW.",
  },
  {
    kicker: "CHESS",
    head: ["GUKESH-SINDAROV", "MARATHON DRAW"],
    deck: "GAME 3 OF WORLD TITLE ENDS LEVEL.",
  },
  {
    kicker: "FRANCE",
    head: ["DEPARDIEU TO FACE", "TRIAL OVER 2018 CASE"],
    deck: "COURT ORDERS TRIAL ON RAPE CLAIM.",
  },
];

const BRIEFS: string[] = [
  "TRUMP DEMANDS PROBE INTO 'FAKE' US GDP AFTER GROWTH REVISED TO 4.3%",
  "INDIA TOP COURT: BIHAR MOVE ILLEGAL; EX-MP ANAND MOHAN'S EARLY RELEASE VOID",
  "INDIA'S TOP COURT ALSO RULES ON PMLA LAW IN FRIDAY JUDGMENT",
  "EBOLA OUTBREAK IN CONGO PASSES 12,000 CASES AS UNREST FORCES STAFF OUT",
  "NEPAL DECLARES 4,000 MISSING LANDSLIDE VICTIMS DEAD",
  "BELGIUM OPENS EUROPE'S LARGEST SATELLITE FACTORY, CAPACITY 500 A YEAR",
  "KIM JONG UN VOWS PERMANENT NUCLEAR ARSENAL, ACCUSES US OF RAISING THREAT",
  "BANGKOK REFINERY BLAST HURTS 9, THREE CRITICAL; EVACUATION WARNING ISSUED",
  "ZELENSKY SAYS US TOO FOCUSED ON MIDDLE EAST",
  "BLACK FRIDAY SALES OPEN AS SHOPPERS HUNT DEALS WORLDWIDE",
  "NEW ZEALAND ELECTION FINAL COUNT RELEASED",
  "GEORDIE BARRETT TO CAPTAIN ALL BLACKS FOR THE FIRST TIME",
  "THANKSGIVING TRAVEL: 1,000+ US FLIGHTS CANCELLED OR DELAYED BY STORM",
  "MACY'S 100TH PARADE DELAYED FOR THE FIRST TIME AS STORM HITS NEW YORK",
  "UK NET MIGRATION LOWEST SINCE 1997, OUTSIDE THE PANDEMIC YEARS",
  "GUKESH AND SINDAROV DRAW MARATHON GAME 3 AT WORLD CHESS CHAMPIONSHIP",
  "DEPARDIEU TO STAND TRIAL OVER ALLEGED RAPE FROM 2018, COURT RULES",
  "HAMAS WEIGHS RESPONSE AFTER ISRAEL KILLS 10 IN GAZA, REUTERS REPORTS",
  "REGIONAL TENSIONS RISE AFTER KUWAIT STRIKE; TEHRAN DENIES ROLE",
  "THANKSGIVING STORM LEAVES 500,000+ US HOMES WITHOUT POWER",
];

// ---------- drawing ----------
function drawDrone(cx: number, cy: number): void {
  const hubs: Array<[number, number]> = [
    [cx - 72, cy - 22],
    [cx + 72, cy - 22],
    [cx - 72, cy + 22],
    [cx + 72, cy + 22],
  ];
  for (const [hx, hy] of hubs) drawLine(cx, cy, hx, hy, INK);
  fillRect(cx - 26, cy - 8, 52, 16, INK);
  fillRect(cx + 18, cy - 3, 8, 6, GOLD);
  for (const [hx, hy] of hubs) {
    fillCircle(hx, hy, 17, INK);
    fillCircle(hx, hy, 13, PAPER);
    fillCircle(hx, hy, 3, INK);
  }
}

function drawFeaturedCell(x: number, y: number, s: Story): void {
  drawText(x, y, s.kicker, 2, RED);
  drawText(x, y + 17, s.head[0], 3, INK);
  drawText(x, y + 42, s.head[1], 3, INK);
  drawText(x, y + 67, s.deck, 2, INK);
}

function drawBrief(x: number, y: number, text: string): void {
  fillRect(x, y + 4, 6, 6, RED);
  const lines = wrapText(text, 38);
  for (let i = 0; i < lines.length; i++) {
    drawText(x + 12, y + i * 15, lines[i], 2, INK);
  }
}

function drawPage(): void {
  // Double border frame.
  rectBorder(8, 8, W - 16, H - 16, 3, INK);
  rectBorder(16, 16, W - 32, H - 32, 1, GREY);

  // Masthead.
  centerText(30, "THE WORLD IN ONE PAGE", 5, INK);
  hline(28, 76, 968, RED, 4);
  centerText(88, "FRIDAY 27 NOVEMBER 2026", 4, RED);
  centerText(
    124,
    "EVERY STORY BELOW HAPPENED OR WAS FIRST REPORTED ON FRIDAY 27 NOVEMBER 2026",
    2,
    GREY,
  );
  hline(28, 148, 968, GREY, 1);

  // Lead story.
  drawText(28, 160, "LEAD STORY - MIDDLE EAST", 2, RED);
  drawText(28, 182, LEAD_HEAD[0], 4, INK);
  drawText(28, 216, LEAD_HEAD[1], 4, INK);
  const deckLines = wrapText(LEAD_DECK, 48);
  for (let i = 0; i < deckLines.length; i++) {
    drawText(28, 252 + i * 15, deckLines[i], 2, INK);
  }
  drawDrone(820, 272);
  hline(28, 306, 968, GREY, 1);

  // Featured grid: 2 columns x 3 rows.
  drawText(28, 316, "TOP STORIES", 2, NAVY);
  const rowY = [338, 434, 530];
  const colX = [28, 528];
  for (let i = 0; i < FEATURED.length; i++) {
    drawFeaturedCell(colX[i % 2], rowY[Math.floor(i / 2)], FEATURED[i]);
  }
  vline(512, 338, 280, RULE, 1);
  hline(28, 430, 968, RULE, 1);
  hline(28, 526, 968, RULE, 1);
  hline(28, 626, 968, GREY, 1);

  // Briefs: 2 columns x 10.
  drawText(28, 636, "AROUND THE WORLD IN BRIEF", 3, NAVY);
  hline(28, 665, 968, RED, 3);
  for (let i = 0; i < BRIEFS.length; i++) {
    const col = Math.floor(i / 10);
    const row = i % 10;
    drawBrief(colX[col], 676 + row * 31, BRIEFS[i]);
  }

  // Footer.
  centerText(994, "DRAWN BY CODE - NO PHOTOGRAPHS - MAKE.FUN DAILY NEWS IMAGE", 1, GREY);
}

// ---------- CRC32 / Adler32 ----------
const CRC_TABLE: number[] = (() => {
  const t: number[] = new Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(buf: Buffer): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < buf.length; i++) {
    a = (a + buf[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

// ---------- DEFLATE (fixed Huffman, RFC 1951) ----------
class BitWriter {
  bytes: number[] = [];
  cur = 0;
  nbits = 0;

  write(value: number, count: number): void {
    for (let i = 0; i < count; i++) {
      if ((value >> i) & 1) this.cur |= 1 << this.nbits;
      this.nbits++;
      if (this.nbits === 8) {
        this.bytes.push(this.cur);
        this.cur = 0;
        this.nbits = 0;
      }
    }
  }

  // Extra bits and block headers pack LSB-first; Huffman codes pack
  // MSB-first (RFC 1951 section 3.1.1), so codes need their own writer.
  writeCode(code: number, count: number): void {
    for (let i = count - 1; i >= 0; i--) {
      if ((code >> i) & 1) this.cur |= 1 << this.nbits;
      this.nbits++;
      if (this.nbits === 8) {
        this.bytes.push(this.cur);
        this.cur = 0;
        this.nbits = 0;
      }
    }
  }

  finish(): Buffer {
    if (this.nbits > 0) this.bytes.push(this.cur);
    return Buffer.from(this.bytes);
  }
}

const LEN_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
  163, 195, 227, 258,
];
const LEN_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const LEN_CODE = [
  257, 258, 259, 260, 261, 262, 263, 264, 265, 266, 267, 268, 269, 270, 271, 272, 273, 274, 275,
  276, 277, 278, 279, 280, 281, 282, 283, 284, 285,
];
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537,
  2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
  13,
];

function litCode(sym: number): [number, number] {
  if (sym < 144) return [0x30 + sym, 8];
  if (sym < 256) return [0x190 + (sym - 144), 9];
  if (sym < 280) return [sym - 256, 7];
  return [0xc0 + (sym - 280), 8];
}

function lenCode(len: number): [number, number, number] {
  if (len === 258) return [285, 0, 0];
  for (let i = 0; i < LEN_BASE.length - 1; i++) {
    if (len >= LEN_BASE[i] && len < LEN_BASE[i + 1]) {
      return [LEN_CODE[i], LEN_EXTRA[i], len - LEN_BASE[i]];
    }
  }
  return [285, 0, 0];
}

function distCode(d: number): [number, number, number] {
  for (let i = 0; i < DIST_BASE.length; i++) {
    const base = DIST_BASE[i];
    const next = i + 1 < DIST_BASE.length ? DIST_BASE[i + 1] : 32769;
    if (d >= base && d < next) return [i, DIST_EXTRA[i], d - base];
  }
  return [29, 13, 0];
}

type Token = { lit: number } | { len: number; dist: number };

function deflateFixed(data: Buffer): Buffer {
  const n = data.length;
  const head = new Int32Array(1 << 15).fill(-1);
  const prev = new Int32Array(n).fill(-1);
  const tokens: Token[] = [];
  const hash3 = (p: number): number =>
    ((data[p] * 256 + data[p + 1]) * 256 + data[p + 2]) & 0x7fff;
  const insert = (p: number): void => {
    if (p + 2 >= n) return;
    const h = hash3(p);
    prev[p] = head[h];
    head[h] = p;
  };

  let pos = 0;
  while (pos < n) {
    let bestLen = 0;
    let bestDist = 0;
    if (pos + 2 < n) {
      const h = hash3(pos);
      let cand = head[h];
      let tries = 0;
      while (cand !== -1 && tries < 64) {
        const dist = pos - cand;
        if (dist > 32768) break;
        let l = 0;
        const maxL = Math.min(258, n - pos);
        while (l < maxL && data[cand + l] === data[pos + l]) l++;
        if (l >= 3 && l > bestLen) {
          bestLen = l;
          bestDist = dist;
          if (l >= 258) break;
        }
        cand = prev[cand];
        tries++;
      }
    }
    if (bestLen >= 3) {
      tokens.push({ len: bestLen, dist: bestDist });
      for (let j = 0; j < bestLen; j++) insert(pos + j);
      pos += bestLen;
    } else {
      tokens.push({ lit: data[pos] });
      insert(pos);
      pos++;
    }
  }

  const bw = new BitWriter();
  bw.write(1, 1); // BFINAL
  bw.write(1, 2); // BTYPE 01 = fixed Huffman
  for (const t of tokens) {
    if ("lit" in t) {
      const [code, len] = litCode(t.lit);
      bw.writeCode(code, len);
    } else {
      const [lc, le, lv] = lenCode(t.len);
      const [code, clen] = litCode(lc);
      bw.writeCode(code, clen);
      if (le > 0) bw.write(lv, le);
      const [dc, de, dv] = distCode(t.dist);
      bw.writeCode(dc, 5);
      if (de > 0) bw.write(dv, de);
    }
  }
  const [ecode, elen] = litCode(256); // end of block
  bw.writeCode(ecode, elen);
  return bw.finish();
}

// ---------- PNG ----------
function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crcIn = Buffer.concat([Buffer.from(type, "ascii"), data]);
  out.writeUInt32BE(crc32(crcIn), 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  const raw = Buffer.alloc((W + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W + 1)] = 0; // filter: none
    raw.set(fb.subarray(y * W, (y + 1) * W), y * (W + 1) + 1);
  }
  const comp = deflateFixed(raw);
  const z = Buffer.concat([Buffer.from([0x78, 0x01]), comp, Buffer.alloc(4)]);
  z.writeUInt32BE(adler32(raw), 2 + comp.length);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 3; // color type: palette
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const plte = Buffer.alloc(PALETTE.length * 3);
  PALETTE.forEach(([r, g, b], i) => {
    plte[i * 3] = r;
    plte[i * 3 + 1] = g;
    plte[i * 3 + 2] = b;
  });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("PLTE", plte),
    pngChunk("IDAT", z),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- main ----------
function main(): void {
  drawPage();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "entry.png"), encodePng());
}

main();
