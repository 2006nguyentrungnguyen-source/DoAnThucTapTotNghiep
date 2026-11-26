import { useState } from 'react';
import { validate } from '../utils/validators';
import { useToast } from '../store/ToastContext';

/** Form nhỏ gọn: giá trị, lỗi client, lỗi server (422) */
export function useForm(initial, schema = {}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();

  const set = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
  };
  const bind = (name) => ({
    name,
    value: values[name] ?? '',
    onChange: (e) => set(name, e.target.type === 'checkbox' ? e.target.checked : e.target.value),
  });

  const submit = (fn) => async (e) => {
    e?.preventDefault?.();
    const errs = validate(values, schema);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSubmitting(true);
    try {
      await fn(values);
    } catch (err) {
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      else toast?.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return { values, setValues, errors, setErrors, set, bind, submit, submitting, reset: () => setValues(initial) };
}
