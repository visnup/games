import { config } from "kit/playwright.ts";

// each page draws the map in software, and more at once slow each other past their time limits
export default { ...config(3050), workers: 5 };
