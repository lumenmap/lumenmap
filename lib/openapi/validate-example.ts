type JsonSchema = {
  $ref?: string;
  oneOf?: readonly JsonSchema[];
  type?: string | readonly string[];
  const?: unknown;
  enum?: readonly unknown[];
  required?: readonly string[];
  properties?: Record<string, JsonSchema>;
  additionalProperties?: boolean | JsonSchema;
  items?: JsonSchema;
  minimum?: number;
};

type OpenApiComponents = {
  schemas: Record<string, JsonSchema>;
};

function typeOf(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (Number.isInteger(value)) return "integer";
  return typeof value;
}

function resolveSchema(
  schema: JsonSchema,
  components: OpenApiComponents,
): JsonSchema {
  if (!schema.$ref) return schema;
  const prefix = "#/components/schemas/";
  if (!schema.$ref.startsWith(prefix)) {
    throw new Error(`Unsupported $ref ${schema.$ref}`);
  }
  const name = schema.$ref.slice(prefix.length);
  const resolved = components.schemas[name];
  if (!resolved) {
    throw new Error(`Unknown schema ${name}`);
  }
  return resolved;
}

function matchesType(value: unknown, expected: string): boolean {
  const actual = typeOf(value);
  if (expected === "number") {
    return actual === "number" || actual === "integer";
  }
  if (expected === "integer") {
    return actual === "integer";
  }
  return actual === expected;
}

/** Returns a list of schema violations for one OpenAPI example value. */
export function validateExampleAgainstSchema(
  value: unknown,
  schema: JsonSchema,
  components: OpenApiComponents,
  path = "$",
): string[] {
  const resolved = resolveSchema(schema, components);

  if (resolved.oneOf) {
    const branchErrors = resolved.oneOf.map((branch) =>
      validateExampleAgainstSchema(value, branch, components, path),
    );
    if (branchErrors.some((errors) => errors.length === 0)) {
      return [];
    }
    return [
      `${path}: matched no oneOf branch (${branchErrors
        .map((errors) => errors.join("; "))
        .join(" | ")})`,
    ];
  }

  const errors: string[] = [];

  if (resolved.const !== undefined && value !== resolved.const) {
    errors.push(`${path}: expected const ${JSON.stringify(resolved.const)}`);
  }

  if (resolved.enum && !resolved.enum.includes(value)) {
    errors.push(`${path}: expected one of ${resolved.enum.join(", ")}`);
  }

  if (resolved.type) {
    const expected = Array.isArray(resolved.type)
      ? resolved.type
      : [resolved.type];
    if (!expected.some((item) => matchesType(value, item))) {
      errors.push(
        `${path}: expected type ${expected.join("|")}, got ${typeOf(value)}`,
      );
      return errors;
    }
  }

  if (
    typeof value === "number" &&
    resolved.minimum !== undefined &&
    value < resolved.minimum
  ) {
    errors.push(`${path}: expected minimum ${resolved.minimum}`);
  }

  if (Array.isArray(value) && resolved.items) {
    value.forEach((item, index) => {
      errors.push(
        ...validateExampleAgainstSchema(
          item,
          resolved.items as JsonSchema,
          components,
          `${path}[${index}]`,
        ),
      );
    });
  }

  if (value && typeof value === "object" && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    for (const key of resolved.required ?? []) {
      if (!(key in record)) {
        errors.push(`${path}: missing required property "${key}"`);
      }
    }
    for (const [key, child] of Object.entries(record)) {
      const propertySchema = resolved.properties?.[key];
      if (propertySchema) {
        errors.push(
          ...validateExampleAgainstSchema(
            child,
            propertySchema,
            components,
            `${path}.${key}`,
          ),
        );
        continue;
      }
      if (resolved.additionalProperties === false) {
        errors.push(`${path}: unexpected property "${key}"`);
      } else if (
        resolved.additionalProperties &&
        typeof resolved.additionalProperties === "object"
      ) {
        errors.push(
          ...validateExampleAgainstSchema(
            child,
            resolved.additionalProperties,
            components,
            `${path}.${key}`,
          ),
        );
      }
    }
  }

  return errors;
}
