// Expressive Code options that hold functions must live here, not in
// astro.config.mjs, which Starlight serializes.
import { defineEcConfig } from "@astrojs/starlight/expressive-code";

// A scroll container must be reachable by keyboard (axe:
// scrollable-region-focusable): a long code line scrolls sideways inside its
// block, so every block is a focus stop. Tables get theirs from
// src/components/Head.astro.
const focusableCodeBlocks = {
  name: "focusable-code-blocks",
  hooks: {
    postprocessRenderedBlock: ({ renderData }) => {
      const visit = (node) => {
        if (node.type === "element" && node.tagName === "pre") node.properties = { ...node.properties, tabIndex: 0 };
        for (const child of node.children || []) visit(child);
      };
      visit(renderData.blockAst);
    }
  }
};

export default defineEcConfig({ plugins: [focusableCodeBlocks] });
