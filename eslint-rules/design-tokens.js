// ESLint plugin that runs the design-token linter in the editor.
import { readFileSync } from "node:fs";
import { resolve, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { checkDesign } from "../src/lib/design/check-core.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const allowlist = JSON.parse(readFileSync(resolve(root, "design/allowlist.json"), "utf8"));

const checkRule = {
  meta: { type: "problem", docs: { description: "Only design tokens for color, type, spacing, radius, shadow and motion. See design/DESIGN.md." }, schema: [] },
  create(context) {
    return {
      Program() {
        const filename = context.filename ?? context.getFilename();
        const source = context.sourceCode ?? context.getSourceCode();
        const path = relative(root, filename).split("\\").join("/");
        for (const v of checkDesign([{ path, content: source.text }], { allowlist })) {
          context.report({ loc: { line: v.line, column: 0 }, message: `[${v.rule}] ${v.found}: ${v.suggestion}` });
        }
      },
    };
  },
};

export default { rules: { check: checkRule } };
