/** Path of an installed Playwright Chromium, whatever build it is (the package may expect another one). */
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export function chromiumPath() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const root = join(homedir(), 'Library/Caches/ms-playwright');
  if (!existsSync(root)) return undefined;
  const app = 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
  return readdirSync(root).filter((d) => d.startsWith('chromium-')).sort().reverse()
    .map((d) => join(root, d, app)).find((p) => existsSync(p));
}
