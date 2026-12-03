// Compiled packets number their sections 1, 2, 3 as they render. Tests that
// assert a section's name, place, or content read the packet without those
// numbers; the numbering itself is asserted in outline-contract.test.mjs.
import {
  renderDraftDesign as renderNumberedDesign, renderDraftProposal as renderNumberedProposal
} from "../../runtime/workflow/change/change-lifecycle.mjs";
import { renderDraftUxui as renderNumberedUxui } from "../../runtime/workflow/draft/uxui-render.mjs";

export const unnumbered = (markdown) => String(markdown).replace(/^## \d+(?:\.\d+)*\.? /gm, "## ");
export const renderDraftDesign = (...args) => unnumbered(renderNumberedDesign(...args));
export const renderDraftProposal = (...args) => unnumbered(renderNumberedProposal(...args));
export const renderDraftUxui = (...args) => unnumbered(renderNumberedUxui(...args));
