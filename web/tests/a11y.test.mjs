import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("../css/style.css", import.meta.url), "utf8");
const colour = (name) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))[1];

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a, b) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

test("text colours meet WCAG AA on both pages", () => {
  for (const background of ["paper", "paper-2", "desk"]) {
    for (const text of ["ink", "muted", "saffron-deep"]) {
      const ratio = contrast(colour(text), colour(background));
      assert.ok(ratio >= 4.5, `${text} on ${background}: ${ratio.toFixed(2)}`);
    }
  }
  assert.ok(contrast("#ffffff", colour("saffron-deep")) >= 4.5);
  assert.ok(contrast(colour("ink"), colour("cream")) >= 4.5);
});

test("the large drop cap meets the large-text ratio", () => {
  assert.ok(contrast(colour("saffron-large"), colour("paper")) >= 3);
});

test("shelf lettering is readable on every spine", () => {
  for (const [text, spine] of [["#fbf6ea", "#7a2e1e"], ["#fbf6ea", "#2f4a5a"], ["#fbf6ea", "#a84c08"], ["#2c211c", "#c9a44c"]]) {
    assert.ok(contrast(text, spine) >= 4.5, spine);
  }
});
