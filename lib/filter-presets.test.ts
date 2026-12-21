import test from "node:test";
import assert from "node:assert/strict";
import { parsePresets } from "./filter-presets";
const row={id:crypto.randomUUID(),name:"Week",category:"dex",protocol:"Circle"};
test("ignore malformed, repeated and unsafe rows",()=>{
  assert.deepEqual(parsePresets("{"),[]);
  assert.deepEqual(parsePresets(JSON.stringify([null,{...row,id:"?url"},{...row,category:3},row,row])),[row]);
});
test("bound local presets",()=>{
  assert.equal(parsePresets(JSON.stringify(Array.from({length:11},()=>({...row,id:crypto.randomUUID()})))).length,10);
});
