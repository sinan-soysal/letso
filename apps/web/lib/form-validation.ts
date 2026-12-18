export type ValidationErrors = Record<string, string>;

export function validateRequired(
  fields: { key: string; value: unknown; label: string }[],
): ValidationErrors {
  const errors: ValidationErrors = {};
  for (const field of fields) {
    const v = field.value;
    if (v === null || v === undefined) {
      errors[field.key] = `${field.label} is required`;
      continue;
    }
    if (typeof v === 'string' && v.trim().length === 0) {
      errors[field.key] = `${field.label} is required`;
      continue;
    }
    if (typeof v === 'number' && (Number.isNaN(v) || v < 0)) {
      errors[field.key] = `${field.label} is invalid`;
    }
  }
  return errors;
}

export function mergeErrors(...sources: ValidationErrors[]): ValidationErrors {
  return Object.assign({}, ...sources);
}
