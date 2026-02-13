import { describe, it, expect } from "vitest";
import { validateExtraction } from "@/lib/schema/validator";
import { generateWrappedSchema } from "@/lib/schema/converter";
import type { ProjectSchema } from "@/lib/schema/types";

const schema: ProjectSchema = {
  version: 1,
  root: {
    id: "root",
    name: "root",
    type: "object",
    fields: [
      { id: "f1", name: "name", type: "string", required: true },
      { id: "f2", name: "age", type: "integer", min: 0, max: 150 },
    ],
  },
};

describe("validateExtraction", () => {
  const jsonSchema = generateWrappedSchema(schema, false);

  it("validates a correct extraction", () => {
    const data = {
      data: { name: "Alice", age: 30 },
      meta: {
        source_language: "en",
        timestamp_extracted: "2025-01-01T00:00:00Z",
      },
    };
    const result = validateExtraction(data, jsonSchema);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("catches missing required fields", () => {
    const data = {
      data: { age: 30 },
      meta: {
        source_language: "en",
        timestamp_extracted: "2025-01-01T00:00:00Z",
      },
    };
    const result = validateExtraction(data, jsonSchema);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("catches extra properties", () => {
    const data = {
      data: { name: "Alice", age: 30, extra: "field" },
      meta: {
        source_language: "en",
        timestamp_extracted: "2025-01-01T00:00:00Z",
      },
    };
    const result = validateExtraction(data, jsonSchema);
    expect(result.valid).toBe(false);
  });

  it("catches wrong types", () => {
    const data = {
      data: { name: 123, age: "not a number" },
      meta: {
        source_language: "en",
        timestamp_extracted: "2025-01-01T00:00:00Z",
      },
    };
    const result = validateExtraction(data, jsonSchema);
    expect(result.valid).toBe(false);
  });

  it("validates with confidence field when enabled", () => {
    const schemaWithConf = generateWrappedSchema(schema, true);
    const data = {
      data: { name: "Bob", age: 25 },
      meta: {
        source_language: "en",
        timestamp_extracted: "2025-01-01T00:00:00Z",
        confidence: 0.95,
      },
    };
    const result = validateExtraction(data, schemaWithConf);
    expect(result.valid).toBe(true);
  });

  it("rejects confidence out of range", () => {
    const schemaWithConf = generateWrappedSchema(schema, true);
    const data = {
      data: { name: "Bob", age: 25 },
      meta: {
        source_language: "en",
        timestamp_extracted: "2025-01-01T00:00:00Z",
        confidence: 1.5,
      },
    };
    const result = validateExtraction(data, schemaWithConf);
    expect(result.valid).toBe(false);
  });
});
