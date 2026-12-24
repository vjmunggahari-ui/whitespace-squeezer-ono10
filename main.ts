// Whitespace Squeezer: fastest Node 22 normalizer.
//
// Reads the UTF-8 file named by argv[2], collapses every run of spaces/tabs
// to one space, trims each line, keeps the newline structure exactly, and
// writes the result to stdout.
//
// Byte-level scan: in UTF-8 the bytes 0x20 (space), 0x09 (tab) and 0x0A
// (newline) never occur inside a multi-byte sequence, so compacting the raw
// buffer in place is exact for any UTF-8 text and avoids decode/encode.
import { readFileSync, writeSync } from "node:fs";

const buf = readFileSync(process.argv[2]);
const n = buf.length;
let w = 0;
let r = 0;
let lineStart = 1;

while (r < n) {
  let c = buf[r];
  if (c !== 32 && c !== 9 && c !== 10) {
    // Run of ordinary bytes: copy through. Short runs copy byte by byte;
    // past 32 bytes, scan to the run's end and move it with one native
    // copy (measured faster on long tokens, equal on prose).
    lineStart = 0;
    const lim = r + 32 < n ? r + 32 : n;
    do {
      buf[w++] = c;
      r++;
      if (r >= lim) break;
      c = buf[r];
    } while (c !== 32 && c !== 9 && c !== 10);
    if (r < n) {
      c = buf[r];
      if (c !== 32 && c !== 9 && c !== 10) {
        const s0 = r;
        do {
          r++;
          if (r >= n) break;
          c = buf[r];
        } while (c !== 32 && c !== 9 && c !== 10);
        if (w !== s0) buf.copy(buf, w, s0, r);
        w += r - s0;
      }
    }
    continue;
  }
  if (c === 10) {
    buf[w++] = 10;
    r++;
    lineStart = 1;
    continue;
  }
  // Run of spaces/tabs: emit one space only when it sits between two
  // ordinary bytes on the same line (not leading, not trailing).
  do {
    r++;
    if (r >= n) break;
    c = buf[r];
  } while (c === 32 || c === 9);
  if (!lineStart && r < n && c !== 10) buf[w++] = 32;
}

let off = 0;
while (off < w) off += writeSync(1, buf, off, w - off);
