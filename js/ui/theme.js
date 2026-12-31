// The page's colors, for what is drawn on canvases. css/style.css has the same ones as
// variables, for everything else; tests/ui/theme.test.js keeps the two alike.
//
// The neutrals have the tint of a pane of glass seen from its edge, from the deepest (what
// the views are drawn on) to the nearest (a control under the pointer). See docs/ui-design.md,
// "Color".

export const THEME = /** @type {const} */ ({
  /** What the views, the timeline and the lists of code lie in. */
  well: "#081012",
  /** The page behind everything. */
  page: "#0d1719",
  /** The machine's frame, the dock, the panels. */
  panel: "#142124",
  /** Something that stands on a panel, or in a well: a core, a card. */
  raised: "#1b2b2f",
  /** A control. */
  control: "#26393e",
  /** A control under the pointer, or chosen. */
  hover: "#334a50",
  /** Edges: between parts, and around something that stands out. */
  line: "#26383c",
  edge: "#40585e",
  /** Text: what is said, what goes with it, and what is there if one looks for it. */
  text: "#e9f1f1",
  text2: "#b9c8ca",
  text3: "#8fa2a6",
  /** The comments over a program's parts. */
  comment: "#86ad73",
  /** Inside a line of a program: numbers, and names that somebody gave (U77). */
  number: "#dcc49a",
  name: "#c6bcec",
  /** A mistake in a program that one writes. */
  mistake: "#ff9d8f",
  /** The page's own color: act here, and now (U19). */
  amber: "#ffb224",
  amberText: "#ffc766",
});
