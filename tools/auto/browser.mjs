// The games that live on a web page play in a real browser, without a window: the Chrome or Edge of this computer.
import { chromium } from 'playwright-core';

/** CHROME=/path/to/chrome names another one. */
export async function launch() {
  const ways = [process.env.CHROME && { executablePath: process.env.CHROME }, { channel: 'chrome' }, { channel: 'msedge' }, {}].filter(Boolean);
  for (const way of ways) try { return await chromium.launch(way); } catch (e) { if (way.executablePath) throw e; }
  throw new Error('no browser: install Google Chrome, or give the path of a Chromium with CHROME=');
}
