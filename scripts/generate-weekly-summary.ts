#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { buildFixtureDataset } from "../lib/hubble/fixture";
import { buildWeeklySummaryMarkdown } from "../lib/summary/weekly-markdown";
import type { Period } from "../lib/types";

function parseArgs(argv: string[]) {
  let period: Period = "7d";
  let outFile: string | null = null;
  let inputFile: string | null = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--period" && argv[i + 1]) {
      period = argv[++i] as Period;
    } else if (arg === "--out" && argv[i + 1]) {
      outFile = argv[++i];
    } else if (arg === "--input" && argv[i + 1]) {
      inputFile = argv[++i];
    }
  }
  return { period, outFile, inputFile };
}

function main() {
  const { period, outFile, inputFile } = parseArgs(process.argv.slice(2));
  const dataset = inputFile
    ? JSON.parse(fs.readFileSync(path.resolve(inputFile), "utf8"))
    : buildFixtureDataset(period);

  const markdown = buildWeeklySummaryMarkdown(dataset);

  if (outFile) {
    const target = path.resolve(outFile);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, markdown, "utf8");
    console.log(`Wrote weekly summary template to ${target}`);
  } else {
    process.stdout.write(markdown);
  }
}

main();
