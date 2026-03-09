import { useState, useCallback } from 'react';

interface FieldConfig {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  patternMessage?: string;
  validate?: (value: string, values: Record<string, string>) => string | null;
}

type FormErrors = Record<string, string>;
type FormValues = Record<string, string>;
type FormTouched = Record<string, boolean>;

export function useFormValidation(schema: Record<string, FieldConfig>) {
  const [values, setValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<FormTouched>({});
  const [submitting, setSubmitting] = useState(false);

  const validateField = useCallback((name: string, value: string): string | null => {
    const config = schema[name];
    if (!config) return null;

    if (config.required && !value.trim()) {
      return `${name} is required`;
    }
    if (config.minLength && value.length < config.minLength) {
      return `${name} must be at least ${config.minLength} characters`;
    }
    if (config.maxLength && value.length > config.maxLength) {
      return `${name} must be at most ${config.maxLength} characters`;
    }
    if (config.pattern && !config.pattern.test(value)) {
      return config.patternMessage || `${name} is invalid`;
    }
    if (config.validate) {
      return config.validate(value, values);
    }
    return null;
  }, [schema, values]);

  const handleChange = useCallback((name: string, value: string) => {
    setValues(prev => ({ ...prev, [name]: value }));
    if (touched[name]) {
      const error = validateField(name, value);
      setErrors(prev => ({ ...prev, [name]: error || '' }));
    }
  }, [touched, validateField]);

  const handleBlur = useCallback((name: string) => {
    setTouched(prev => ({ ...prev, [name]: true }));
    const error = validateField(name, values[name] || '');
    setErrors(prev => ({ ...prev, [name]: error || '' }));
  }, [values, validateField]);

  const validateAll = useCallback((): boolean => {
    const newErrors: FormErrors = {};
    let isValid = true;

    for (const [name] of Object.entries(schema)) {
      const error = validateField(name, values[name] || '');
      if (error) {
        newErrors[name] = error;
        isValid = false;
      }
    }

    setErrors(newErrors);
    setTouched(Object.keys(schema).reduce((acc, key) => ({ ...acc, [key]: true }), {}));
    return isValid;
  }, [schema, values, validateField]);

  const handleSubmit = useCallback(async (onSubmit: (values: FormValues) => Promise<void>) => {
    if (!validateAll()) return;
    setSubmitting(true);
    try {
      await onSubmit(values);
    } finally {
      setSubmitting(false);
    }
  }, [values, validateAll]);

  const reset = useCallback(() => {
    setValues({});
    setErrors({});
    setTouched({});
    setSubmitting(false);
  }, []);

  return { values, errors, touched, submitting, handleChange, handleBlur, handleSubmit, reset };
}

// Example usage:
// const { values, errors, handleChange, handleBlur, handleSubmit } = useFormValidation({
//   email: { required: true, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, patternMessage: 'Invalid email' },
//   password: { required: true, minLength: 8 },
//   confirmPassword: { required: true, validate: (v, vals) => v !== vals.password ? 'Passwords must match' : null },
// });
