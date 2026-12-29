import React, { useId } from 'react';
import { Search, X, ChevronDown } from 'lucide-react';

const FieldShell = ({ id, label, hint, error, required, children, className = '' }) => (
  <div className={`space-y-1.5 ${className}`}>
    {label && (
      <label
        htmlFor={id}
        className="block text-[12px] font-medium text-ink-secondary"
      >
        {label}
        {required && <span className="text-negative ml-0.5" aria-hidden="true">*</span>}
      </label>
    )}
    {children}
    {error ? (
      <p id={`${id}-error`} role="alert" className="text-[11.5px] font-medium text-negative">
        {error}
      </p>
    ) : hint ? (
      <p id={`${id}-hint`} className="text-[11.5px] text-ink-muted">
        {hint}
      </p>
    ) : null}
  </div>
);

const controlBoxClass = (error) =>
  `flex items-center gap-2 w-full h-12 md:h-10 px-3 rounded-[10px] bg-surface border transition-all duration-150 ${
    error
      ? 'border-negative focus-within:ring-2 focus-within:ring-negative/15'
      : 'border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15'
  }`;

/**
 * Input — unified form text/number/date input with label, error, hint, icons & optional clear button.
 */
export const Input = React.forwardRef(
  (
    {
      id: idProp,
      label,
      hint,
      error,
      required,
      leftIcon: LeftIcon,
      rightSlot,
      clearable = false,
      onClear,
      value,
      className = '',
      inputClassName = '',
      ...rest
    },
    ref
  ) => {
    const autoId = useId();
    const id = idProp || autoId;
    const showClear = clearable && value !== '' && value !== undefined && value !== null;

    return (
      <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
        <div className={controlBoxClass(error)}>
          {LeftIcon && <LeftIcon className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />}
          <input
            ref={ref}
            id={id}
            value={value}
            required={required}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
            className={`flex-1 min-w-0 bg-transparent text-[14px] text-ink placeholder:text-ink-muted outline-none ${inputClassName}`}
            {...rest}
          />
          {showClear && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear input"
              className="w-6 h-6 rounded-full hover:bg-subtle text-ink-muted hover:text-ink inline-flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {rightSlot && <div className="shrink-0">{rightSlot}</div>}
        </div>
      </FieldShell>
    );
  }
);
Input.displayName = 'Input';

/**
 * Select — native accessible select (optimal on Capacitor Android) with crisp styling & chevron.
 */
export const Select = React.forwardRef(
  (
    {
      id: idProp,
      label,
      hint,
      error,
      required,
      options,
      placeholder,
      children,
      className = '',
      selectClassName = '',
      ...rest
    },
    ref
  ) => {
    const autoId = useId();
    const id = idProp || autoId;

    return (
      <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
        <div className={`relative ${controlBoxClass(error)} pr-9`}>
          <select
            ref={ref}
            id={id}
            required={required}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
            className={`flex-1 min-w-0 bg-transparent text-[14px] text-ink outline-none appearance-none cursor-pointer ${selectClassName}`}
            {...rest}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {Array.isArray(options)
              ? options.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                    className="bg-surface text-ink"
                  >
                    {opt.label}
                  </option>
                ))
              : children}
          </select>
          <ChevronDown
            className="w-4 h-4 text-ink-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        </div>
      </FieldShell>
    );
  }
);
Select.displayName = 'Select';

/**
 * SearchInput — dedicated search control with clear button, Escape-to-clear, and optional shortcut pill.
 */
export const SearchInput = React.forwardRef(
  (
    {
      value = '',
      onChange,
      onClear,
      placeholder = 'Search...',
      shortcut,
      className = '',
      ...rest
    },
    ref
  ) => {
    const handleClear = () => {
      if (onClear) onClear();
      else onChange?.({ target: { value: '' } });
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && value) {
        e.preventDefault();
        handleClear();
      }
      rest.onKeyDown?.(e);
    };

    return (
      <div className={`${controlBoxClass(false)} ${className}`}>
        <Search className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
        <input
          ref={ref}
          type="search"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="flex-1 min-w-0 bg-transparent text-[14px] text-ink placeholder:text-ink-muted outline-none [&::-webkit-search-cancel-button]:hidden"
          {...rest}
          onKeyDown={handleKeyDown}
        />
        {value ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="w-6 h-6 rounded-full hover:bg-subtle text-ink-muted hover:text-ink inline-flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : shortcut ? (
          <kbd className="hidden sm:inline-flex px-1.5 py-0.5 rounded-md bg-subtle border border-line text-[10px] font-semibold text-ink-muted shrink-0">
            {shortcut}
          </kbd>
        ) : null}
      </div>
    );
  }
);
SearchInput.displayName = 'SearchInput';
