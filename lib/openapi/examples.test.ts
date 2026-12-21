import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { openApiDocument } from "./document";
import { validateExampleAgainstSchema } from "./validate-example";
import {
  apiErrorSchema,
  publicActivityValidationErrorSchema,
  publicProtocolHealthValidationErrorSchema,
  rateLimitErrorSchema,
} from "@/lib/schemas/api-error";
import { publicProtocolHealthValidationErrorBody } from "@/lib/schemas/protocol-health";
import { publicValidationErrorBody } from "@/lib/schemas/validate-activity-response";
import { activityPartialSoftFailExample } from "./examples";

type ExampleRecord = {
  path: string;
  method: string;
  status: string;
  name: string;
  value: unknown;
};

type JsonMap = Record<string, unknown>;

function isRecord(value: unknown): value is JsonMap {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function collectExamples(): ExampleRecord[] {
  const collected: ExampleRecord[] = [];
  for (const [path, pathItem] of Object.entries(openApiDocument.paths)) {
    if (!isRecord(pathItem)) continue;
    for (const [method, operation] of Object.entries(pathItem)) {
      if (!isRecord(operation) || !isRecord(operation.responses)) continue;
      for (const [status, response] of Object.entries(operation.responses)) {
        if (!isRecord(response) || !isRecord(response.content)) continue;
        const json = response.content["application/json"];
        if (!isRecord(json) || !isRecord(json.examples)) continue;
        for (const [name, example] of Object.entries(json.examples)) {
          if (!isRecord(example) || !("value" in example)) continue;
          collected.push({
            path,
            method,
            status,
            name,
            value: example.value,
          });
        }
      }
    }
  }
  return collected.sort((a, b) =>
    `${a.path} ${a.method} ${a.status} ${a.name}`.localeCompare(
      `${b.path} ${b.method} ${b.status} ${b.name}`,
    ),
  );
}

function schemaFor(path: string, method: string, status: string): unknown {
  const paths = openApiDocument.paths as Record<string, unknown>;
  const pathItem = paths[path];
  if (!isRecord(pathItem)) {
    throw new Error(`Missing path ${path}`);
  }
  const operation = pathItem[method];
  if (!isRecord(operation) || !isRecord(operation.responses)) {
    throw new Error(`Missing ${method} ${path}`);
  }
  const response = operation.responses[status];
  if (!isRecord(response) || !isRecord(response.content)) {
    throw new Error(`Missing ${status} for ${method} ${path}`);
  }
  const json = response.content["application/json"];
  if (!isRecord(json) || !("schema" in json)) {
    throw new Error(`Missing schema for ${method} ${path} ${status}`);
  }
  return json.schema;
}

describe("OpenAPI error and partial-failure examples", () => {
  const examples = collectExamples();

  it("documents 400, 429, 5xx, and partial soft-fail examples", () => {
    const statuses = new Set(examples.map((example) => example.status));
    assert.ok(statuses.has("200"));
    assert.ok(statuses.has("400"));
    assert.ok(statuses.has("429"));
    assert.ok(statuses.has("500"));
    assert.ok(statuses.has("503"));

    const activity200 = examples.filter(
      (example) =>
        example.path === "/api/v1/activity" &&
        example.status === "200" &&
        example.name === "partialSoftFail",
    );
    assert.equal(activity200.length, 1);
  });

  it("validates every response example against its OpenAPI schema", () => {
    for (const example of examples) {
      const schema = schemaFor(example.path, example.method, example.status);
      const errors = validateExampleAgainstSchema(
        example.value,
        schema as never,
        openApiDocument.components as never,
      );
      assert.deepEqual(
        errors,
        [],
        `${example.method.toUpperCase()} ${example.path} ${example.status} ${example.name}: ${errors.join("; ")}`,
      );
    }
  });

  it("aligns error examples with Zod public helpers", () => {
    for (const example of examples) {
      if (example.status === "429") {
        rateLimitErrorSchema.parse(example.value);
        continue;
      }
      if (example.status === "400" || example.status === "503") {
        if (example.path === "/api/health") continue;
        apiErrorSchema.parse(example.value);
        continue;
      }
      if (example.status === "500") {
        if (
          isRecord(example.value) &&
          "error" in example.value &&
          !("code" in example.value)
        ) {
          publicActivityValidationErrorSchema.parse(example.value);
        } else {
          apiErrorSchema.parse(example.value);
        }
      }
    }

    assert.deepEqual(publicValidationErrorBody(), {
      error: "Activity response failed validation",
    });
    publicActivityValidationErrorSchema.parse(publicValidationErrorBody());
    assert.deepEqual(
      publicProtocolHealthValidationErrorBody(),
      publicProtocolHealthValidationErrorSchema.parse(
        publicProtocolHealthValidationErrorBody(),
      ),
    );
  });

  it("keeps partial soft-fail field names aligned with runtime payloads", () => {
    assert.equal(
      activityPartialSoftFailExample.kpis.activeDestinationAccounts?.value,
      null,
    );
    assert.equal(
      activityPartialSoftFailExample.liquidityFlow.intermediateAssetsAvailable,
      false,
    );
    assert.equal(
      activityPartialSoftFailExample.liquidityFlow.split.rows[0]?.subtypes[0]
        ?.available,
      false,
    );
    assert.deepEqual(
      activityPartialSoftFailExample.liquidityFlow.split.missingSubtypes,
      ["create_passive_sell_offer"],
    );
  });

  it("matches the committed example snapshot", () => {
    const snapshotPath = join(
      dirname(fileURLToPath(import.meta.url)),
      "examples.snapshot.json",
    );
    const snapshot = JSON.parse(readFileSync(snapshotPath, "utf8")) as unknown;
    const current = examples.map(({ path, method, status, name, value }) => ({
      path,
      method,
      status,
      name,
      value,
    }));
    assert.deepEqual(current, snapshot);
  });
});
