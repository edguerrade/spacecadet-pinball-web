import type { BrowserContext, Page } from '@playwright/test';

/** Taps everything the page sends to the speakers into an AnalyserNode. Call before goto(). */
export async function tapAudio(ctx: BrowserContext): Promise<void> {
  await ctx.addInitScript(() => {
    const orig = AudioNode.prototype.connect as (...a: unknown[]) => unknown;
    (AudioNode.prototype as any).connect = function (this: AudioNode, dest: unknown, ...rest: unknown[]) {
      if (dest instanceof AudioDestinationNode) {
        const c = this.context as AudioContext & { __an?: AnalyserNode };
        if (!c.__an) {
          c.__an = c.createAnalyser();
          c.__an.fftSize = 2048;
          (window as any).__audioTap = c.__an;
        }
        orig.call(this, c.__an);
      }
      return orig.call(this, dest, ...rest);
    };
  });
}

/** RMS of the page's audio output over `ms` milliseconds (0 = silence). */
export function audioLevel(page: Page, ms: number): Promise<number> {
  return page.evaluate(async (ms) => {
    const an = (window as any).__audioTap as AnalyserNode | undefined;
    if (!an) return -1;
    const buf = new Float32Array(an.fftSize);
    let sum = 0, n = 0;
    const end = performance.now() + ms;
    while (performance.now() < end) {
      an.getFloatTimeDomainData(buf);
      for (const v of buf) { sum += v * v; n++; }
      await new Promise((r) => setTimeout(r, 40));
    }
    return Math.sqrt(sum / n);
  }, ms);
}
