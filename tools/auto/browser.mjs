// The games that live on a web page play in a real browser, without a window.
import { chromium } from '../../shared/tools/browser.mjs';

export const launch = () => chromium.launch();
