// Finds which General MIDI instruments a song uses, so only those patches are downloaded.
export interface Instruments {
  programs: Set<number>;
  drums: Set<number>;
}

const DRUM_CHANNEL = 9;
const empty = (): Instruments => ({ programs: new Set(), drums: new Set() });

// Shared by both formats: records one channel message.
class Collector {
  result = empty();
  private programSet = new Set<number>(); // channels with an explicit program change
  private playing = new Set<number>(); // melodic channels that play notes

  message(status: number, p1: number) {
    const type = status & 0xf0;
    const ch = status & 0x0f;
    if (type === 0xc0 && ch !== DRUM_CHANNEL) {
      this.result.programs.add(p1 & 0x7f);
      this.programSet.add(ch);
    } else if (type === 0x90) {
      if (ch === DRUM_CHANNEL) this.result.drums.add(p1 & 0x7f);
      else this.playing.add(ch);
    }
  }

  finish(): Instruments {
    // A channel that plays without a program change uses program 0.
    for (const ch of this.playing) if (!this.programSet.has(ch)) this.result.programs.add(0);
    return this.result;
  }
}

const DATA_BYTES: Record<number, number> = { 0x80: 2, 0x90: 2, 0xa0: 2, 0xb0: 2, 0xc0: 1, 0xd0: 1, 0xe0: 2 };

export function scanSmf(bytes: Uint8Array): Instruments {
  const c = new Collector();
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (o: number) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  try {
    if (bytes.length < 14 || tag(0) !== 'MThd') return empty();
    let pos = 8 + v.getUint32(4);
    while (pos + 8 <= bytes.length) {
      const len = v.getUint32(pos + 4);
      const end = Math.min(pos + 8 + len, bytes.length);
      if (tag(pos) === 'MTrk') {
        let p = pos + 8;
        let running = 0;
        const varLen = () => {
          let n = 0;
          let b;
          do {
            b = bytes[p++];
            n = (n << 7) | (b & 0x7f);
          } while (b & 0x80 && p < end);
          return n;
        };
        while (p < end) {
          varLen(); // delta time
          let status = bytes[p];
          if (status === 0xff || status === 0xf0 || status === 0xf7) {
            // Meta (FF type len data) or sysex (F0/F7 len data). Note: varLen() moves p,
            // so read the length before adding it.
            p += status === 0xff ? 2 : 1;
            const len = varLen();
            p += len;
            continue;
          }
          if (status & 0x80) {
            running = status;
            p++;
          } else status = running;
          if (!status) break;
          const n = DATA_BYTES[status & 0xf0] ?? 0;
          c.message(status, bytes[p]);
          p += n;
        }
      }
      pos = end;
    }
  } catch {
    return empty();
  }
  return c.finish();
}

// Full Tilt MIDS: RIFF 'MIDS' + 'fmt ' (timeFormat, maxBuffer, flags) + 'data' blocks of
// {tkStart, cbBuffer, events[]}, each event {delta, [streamId if flags==0], event}.
export function scanMds(bytes: Uint8Array): Instruments {
  const c = new Collector();
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (o: number) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  try {
    if (bytes.length < 32 || tag(0) !== 'RIFF' || tag(8) !== 'MIDS' || tag(12) !== 'fmt ') return empty();
    const fmtSize = v.getUint32(16, true);
    const streamIdUsed = v.getUint32(28, true) === 0;
    let p = 20 + fmtSize;
    if (tag(p) !== 'data') return empty();
    const blocks = v.getUint32(p + 8, true);
    p += 12;
    const eventInts = streamIdUsed ? 3 : 2;
    for (let b = 0; b < blocks && p + 8 <= bytes.length; b++) {
      const cb = v.getUint32(p + 4, true);
      let e = p + 8;
      const end = Math.min(e + cb, bytes.length);
      for (; e + eventInts * 4 <= end; e += eventInts * 4) {
        const event = v.getUint32(e + (eventInts - 1) * 4, true);
        if (event >>> 24 === 0) c.message(event & 0xff, (event >>> 8) & 0xff);
      }
      p += 8 + cb;
    }
  } catch {
    return empty();
  }
  return c.finish();
}

export function mergeInstruments(list: Instruments[]): Instruments {
  const out = empty();
  for (const i of list) {
    i.programs.forEach((x) => out.programs.add(x));
    i.drums.forEach((x) => out.drums.add(x));
  }
  return out;
}
