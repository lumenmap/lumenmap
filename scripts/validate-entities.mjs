#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { categories, entityRegistrySchema, tags } from "../lib/schemas/entities.mjs";

// JSON.parse keeps only the last value of a duplicate key. Scan the already parsed
// source so duplicate top-level addresses cannot be silently overwritten.
function duplicateAddresses(source) {
  const stack = [];
  const keyLines = new Map();
  const duplicates = [];
  let line = 1;

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === "\n") line++;
    if (char === '"') {
      let end = i + 1;
      while (end < source.length) {
        if (source[end] === "\\") {
          end += 2;
        } else if (source[end] === '"') {
          break;
        } else {
          end++;
        }
      }
      if (stack.length === 1 && stack[0] === "{") {
        const key = JSON.parse(source.slice(i, end + 1));
        let next = end + 1;
        while (/\s/.test(source[next] ?? "")) next++;
        if (source[next] === ":") {
          if (keyLines.has(key)) duplicates.push({ address: key, line, firstLine: keyLines.get(key) });
          keyLines.set(key, line);
        }
      }
      i = end;
    } else if (char === "{" || char === "[") {
      stack.push(char);
    } else if (char === "}" || char === "]") {
      stack.pop();
    }
  }

  return { keyLines, duplicates };
}

function issueMessage(issue) {
  const field = issue.path[1];
  if (issue.code === "invalid_format") {
    return "address must be a 56-character G account or C contract ID using uppercase base32";
  }
  if (issue.path.length === 1) return "entity must be an object";
  if (field === "category") return `category must be one of ${categories.join(", ")}`;
  if (field === "tag") return `tag must be one of ${tags.join(", ")}`;
  if (["name", "protocol"].includes(field)) return `${field} must be a non-empty string`;
  return issue.message;
}

export function validateEntities(source) {
  let registry;
  try {
    registry = JSON.parse(source);
  } catch (error) {
    const line = /line (\d+)/.exec(error.message)?.[1] ?? "1";
    return [`${line}: Invalid JSON: ${error.message}`];
  }

  if (registry === null || typeof registry !== "object" || Array.isArray(registry)) {
    return ["1: Registry must be an object keyed by Stellar addresses"];
  }

  const { keyLines, duplicates } = duplicateAddresses(source);
  const errors = [];
  for (const { address, line, firstLine } of duplicates) {
    errors.push(`${line}: ${address}: Duplicate address (first defined on line ${firstLine})`);
  }

  const result = entityRegistrySchema.safeParse(registry);
  if (!result.success) {
    for (const issue of result.error.issues) {
      const address = String(issue.path[0]);
      errors.push(`${keyLines.get(address) ?? 1}: ${address}: ${issueMessage(issue)}`);
    }
  }

  return errors;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const file = resolve(process.argv[2] ?? "data/entities.json");
  try {
    const errors = validateEntities(readFileSync(file, "utf8"));
    if (errors.length) {
      console.error(`${errors.length} validation error(s):\n${errors.map((error) => `${file}:${error}`).join("\n")}`);
      process.exitCode = 1;
    } else {
      console.log(`${file}: entity registry is valid`);
    }
  } catch (error) {
    console.error(`${file}: ${error.message}`);
    process.exitCode = 1;
  }
}
