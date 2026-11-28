import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
export const { chromium, webkit } = require("/Users/hoangtrinh/Desktop/APP/CHROME/Rowpilot/node_modules/playwright");
export const BASE = (process.env.URL || "https://hoanghoang290393.github.io/gripemap/").replace(/\/?$/, "/");
