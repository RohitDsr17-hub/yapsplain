import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tokensToCss } from "../src/index";

const target = fileURLToPath(new URL("../../../apps/web/app/tokens.css", import.meta.url));
writeFileSync(target, tokensToCss());
console.log(`Wrote ${target}`);
