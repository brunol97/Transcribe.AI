import type { SchemaField, ProjectSchema } from "./types";

export type JSONSchema = {
  type: string;
  properties?: Record<string, JSONSchema>;
  required?: string[];
  items?: JSONSchema;
  enum?: string[];
  description?: string;
  minimum?: number;
  maximum?: number;
  additionalProperties?: boolean;
};

function convertField(field: SchemaField): JSONSchema {
  switch (field.type) {
    case "string":
      return buildStringSchema(field);
    case "number":
    case "integer":
      return buildNumericSchema(field);
    case "boolean":
      return { type: "boolean", ...(field.description ? { description: field.description } : {}) };
    case "date":
      return {
        type: "string",
        description: field.description || "ISO 8601 date (YYYY-MM-DD)",
      };
    case "datetime":
      return {
        type: "string",
        description: field.description || "ISO 8601 datetime",
      };
    case "enum":
      return buildEnumSchema(field);
    case "object":
      return buildObjectSchema(field);
    case "array":
      return buildArraySchema(field);
    default:
      return { type: "string" };
  }
}

function buildStringSchema(field: SchemaField): JSONSchema {
  const schema: JSONSchema = { type: "string" };
  if (field.description) schema.description = field.description;
  return schema;
}

function buildNumericSchema(field: SchemaField): JSONSchema {
  const schema: JSONSchema = { type: field.type };
  if (field.description) schema.description = field.description;
  if (field.min !== undefined) schema.minimum = field.min;
  if (field.max !== undefined) schema.maximum = field.max;
  return schema;
}

function buildEnumSchema(field: SchemaField): JSONSchema {
  const schema: JSONSchema = {
    type: "string",
    enum: field.enumValues || [],
  };
  if (field.description) schema.description = field.description;
  return schema;
}

function buildObjectSchema(field: SchemaField): JSONSchema {
  const properties: Record<string, JSONSchema> = {};
  const required: string[] = [];

  if (field.fields) {
    for (const child of field.fields) {
      properties[child.name] = convertField(child);
      // OpenAI Structured Outputs with strict: true requires ALL properties
      // to be listed in required. Non-required fields are handled by allowing
      // nullable types or empty values instead.
      required.push(child.name);
    }
  }

  const schema: JSONSchema = {
    type: "object",
    properties,
    required,
    additionalProperties: false,
  };
  if (field.description) schema.description = field.description;
  return schema;
}

function buildArraySchema(field: SchemaField): JSONSchema {
  const schema: JSONSchema = {
    type: "array",
    items: field.items ? convertField(field.items) : { type: "string" },
  };
  if (field.description) schema.description = field.description;
  return schema;
}

export function convertToJsonSchema(field: SchemaField): JSONSchema {
  return convertField(field);
}

export function generateWrappedSchema(
  projectSchema: ProjectSchema,
  includeConfidence: boolean
): JSONSchema {
  const dataSchema = convertField(projectSchema.root);

  const metaProperties: Record<string, JSONSchema> = {
    source_language: { type: "string", description: "Detected language of the audio source" },
    timestamp_extracted: { type: "string", description: "ISO 8601 timestamp of extraction" },
  };
  const metaRequired = ["source_language", "timestamp_extracted"];

  if (includeConfidence) {
    metaProperties.confidence = {
      type: "number",
      description: "Confidence score between 0 and 1",
      minimum: 0,
      maximum: 1,
    };
    metaRequired.push("confidence");
  }

  return {
    type: "object",
    properties: {
      data: dataSchema,
      meta: {
        type: "object",
        properties: metaProperties,
        required: metaRequired,
        additionalProperties: false,
      },
    },
    required: ["data", "meta"],
    additionalProperties: false,
  };
}
