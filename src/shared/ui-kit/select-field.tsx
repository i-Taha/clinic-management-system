import { useId, type SelectHTMLAttributes } from 'react';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string;
  options: SelectOption[];
  error?: string;
  placeholder?: string;
}

export function SelectField({
  label,
  options,
  error,
  placeholder,
  className = '',
  ...rest
}: SelectFieldProps) {
  const id = useId();
  return (
    <div className="cms-field">
      <label className="cms-field__label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className={`cms-input ${className}`.trim()}
        aria-invalid={error ? true : undefined}
        {...rest}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? (
        <span className="cms-field__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
