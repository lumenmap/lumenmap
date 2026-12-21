import test from "node:test";
import assert from "node:assert/strict";
import { protocolColor, palette } from "./protocol-color";
test("stable protocol names and fallback", () => {
  assert.equal(protocolColor(" Circle "),protocolColor("circle.com"));
  assert.equal(protocolColor("a"),"#93c5fd");
  assert.equal(protocolColor(" A "),protocolColor("a"));
});
test("palette clears AA against zinc-950", () => {
  for (const token of palette) {
    const [r,g,b] = token.slice(1).match(/../g)!.map(x=>((parseInt(x,16)/255+.055)/1.055)**2.4);
    assert.ok((.2126*r+.7152*g+.0722*b+.05)/.054 >= 4.5);
  }
});
