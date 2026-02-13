import Ajv from "ajv";
import addFormats from "ajv-formats";
import type { JSONSchema } from "./converter";

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

export type ValidationResult = {
  valid: boolean;
  errors: Array<{
    path: string;
    message: string;
  }>;
};

export function validateExtraction(
  data: unknown,
  schema: JSONSchema
): ValidationResult {
  const validate = ajv.compile(schema);
  const valid = validate(data);

  if (valid) {
    return { valid: true, errors: [] };
  }

  const errors = (validate.errors || []).map((err) => ({
    path: err.instancePath || "/",
    message: err.message || "Unknown validation error",
  }));

  return { valid: false, errors };
}
