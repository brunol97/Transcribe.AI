export type FieldType =
  | "string"
  | "number"
  | "boolean"
  | "integer"
  | "date"
  | "datetime"
  | "enum"
  | "object"
  | "array";

export type SchemaField = {
  id: string;
  name: string;
  type: FieldType;
  description?: string;
  required?: boolean;
  enumValues?: string[];
  min?: number;
  max?: number;
  items?: SchemaField;
  fields?: SchemaField[];
};

export type ProjectSchema = {
  version: number;
  root: SchemaField;
};

export type ExtractionSettings = {
  strictness: "strict" | "balanced" | "lenient";
  includeConfidence: boolean;
  languageHint: string | null;
  transcriptionModel: string;
  extractionModel: string;
};

export const DEFAULT_SETTINGS: ExtractionSettings = {
  strictness: "strict",
  includeConfidence: false,
  languageHint: null,
  transcriptionModel: "whisper-1",
  extractionModel: "gpt-4o-mini",
};

export const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: "string", label: "String" },
  { value: "number", label: "Number" },
  { value: "integer", label: "Integer" },
  { value: "boolean", label: "Boolean" },
  { value: "date", label: "Date" },
  { value: "datetime", label: "DateTime" },
  { value: "enum", label: "Enum" },
  { value: "object", label: "Object" },
  { value: "array", label: "Array" },
];
