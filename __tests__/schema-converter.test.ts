import { describe, it, expect } from "vitest";
import { convertToJsonSchema, generateWrappedSchema } from "@/lib/schema/converter";
import type { SchemaField, ProjectSchema } from "@/lib/schema/types";

describe("convertToJsonSchema", () => {
  it("converts a simple string field", () => {
    const field: SchemaField = {
      id: "1",
      name: "title",
      type: "string",
      description: "The title",
    };
    expect(convertToJsonSchema(field)).toEqual({
      type: "string",
      description: "The title",
    });
  });

  it("converts a number field with min/max", () => {
    const field: SchemaField = {
      id: "2",
      name: "age",
      type: "integer",
      min: 0,
      max: 150,
    };
    expect(convertToJsonSchema(field)).toEqual({
      type: "integer",
      minimum: 0,
      maximum: 150,
    });
  });

  it("converts an enum field", () => {
    const field: SchemaField = {
      id: "3",
      name: "status",
      type: "enum",
      enumValues: ["active", "inactive", "pending"],
    };
    expect(convertToJsonSchema(field)).toEqual({
      type: "string",
      enum: ["active", "inactive", "pending"],
    });
  });

  it("converts a boolean field", () => {
    const field: SchemaField = {
      id: "4",
      name: "active",
      type: "boolean",
    };
    expect(convertToJsonSchema(field)).toEqual({
      type: "boolean",
    });
  });

  it("converts a date field", () => {
    const field: SchemaField = {
      id: "5",
      name: "birthDate",
      type: "date",
    };
    const result = convertToJsonSchema(field);
    expect(result.type).toBe("string");
    expect(result.description).toContain("date");
  });

  it("converts an object with nested fields", () => {
    const field: SchemaField = {
      id: "6",
      name: "address",
      type: "object",
      fields: [
        { id: "6a", name: "street", type: "string", required: true },
        { id: "6b", name: "city", type: "string", required: true },
        { id: "6c", name: "zip", type: "string" },
      ],
    };
    const result = convertToJsonSchema(field);
    expect(result.type).toBe("object");
    expect(result.additionalProperties).toBe(false);
    expect(result.properties).toHaveProperty("street");
    expect(result.properties).toHaveProperty("city");
    expect(result.properties).toHaveProperty("zip");
    expect(result.required).toEqual(["street", "city", "zip"]);
  });

  it("converts an array of strings", () => {
    const field: SchemaField = {
      id: "7",
      name: "tags",
      type: "array",
      items: { id: "7a", name: "item", type: "string" },
    };
    const result = convertToJsonSchema(field);
    expect(result.type).toBe("array");
    expect(result.items).toEqual({ type: "string" });
  });

  it("converts an array of objects (deeply nested)", () => {
    const field: SchemaField = {
      id: "8",
      name: "contacts",
      type: "array",
      items: {
        id: "8a",
        name: "item",
        type: "object",
        fields: [
          { id: "8a1", name: "name", type: "string", required: true },
          {
            id: "8a2",
            name: "phones",
            type: "array",
            items: { id: "8a2a", name: "item", type: "string" },
          },
        ],
      },
    };
    const result = convertToJsonSchema(field);
    expect(result.type).toBe("array");
    expect(result.items!.type).toBe("object");
    expect(result.items!.properties!.phones.type).toBe("array");
  });
});

describe("generateWrappedSchema", () => {
  const schema: ProjectSchema = {
    version: 1,
    root: {
      id: "root",
      name: "root",
      type: "object",
      fields: [
        { id: "f1", name: "name", type: "string", required: true },
        { id: "f2", name: "count", type: "integer" },
      ],
    },
  };

  it("generates a wrapped schema with data and meta", () => {
    const result = generateWrappedSchema(schema, false);
    expect(result.type).toBe("object");
    expect(result.required).toEqual(["data", "meta"]);
    expect(result.additionalProperties).toBe(false);
    expect(result.properties!.data.type).toBe("object");
    expect(result.properties!.meta.type).toBe("object");
  });

  it("includes confidence when enabled", () => {
    const result = generateWrappedSchema(schema, true);
    const meta = result.properties!.meta;
    expect(meta.properties!.confidence).toBeDefined();
    expect(meta.required).toContain("confidence");
  });

  it("excludes confidence when disabled", () => {
    const result = generateWrappedSchema(schema, false);
    const meta = result.properties!.meta;
    expect(meta.properties!.confidence).toBeUndefined();
    expect(meta.required).not.toContain("confidence");
  });

  it("produces deterministic output", () => {
    const a = JSON.stringify(generateWrappedSchema(schema, true));
    const b = JSON.stringify(generateWrappedSchema(schema, true));
    expect(a).toBe(b);
  });
});
