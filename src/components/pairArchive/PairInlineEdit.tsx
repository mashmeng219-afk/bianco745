import React from 'react';

interface PairInlineEditProps {
  value: string;
  onChange: (next: string) => void;
  editing: boolean;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  ariaLabel?: string;
  as?: 'span' | 'h1' | 'h2' | 'h3' | 'p' | 'div';
}

/**
 * Seamless inline text editor: renders crisp static typography in read mode
 * and a transparent borderless input/textarea with subtle dotted underline in edit mode.
 */
export const PairInlineEdit: React.FC<PairInlineEditProps> = ({
  value,
  onChange,
  editing,
  multiline = false,
  rows = 3,
  placeholder = '내용을 입력하세요',
  className = '',
  inputClassName = '',
  ariaLabel,
  as: Tag = 'span',
}) => {
  if (!editing) {
    return (
      <Tag className={className}>
        {value && value.trim().length > 0 ? value : <span className="opacity-45">{placeholder}</span>}
      </Tag>
    );
  }

  if (multiline) {
    return (
      <textarea
        value={value}
        rows={rows}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full bg-transparent resize-none border-b border-dashed border-current/40 focus:border-current focus:outline-none focus:bg-black/[0.03] px-0.5 py-0.5 transition-colors leading-relaxed ${className} ${inputClassName}`}
      />
    );
  }

  return (
    <input
      type="text"
      value={value}
      placeholder={placeholder}
      aria-label={ariaLabel ?? placeholder}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full min-w-0 bg-transparent border-b border-dashed border-current/40 focus:border-current focus:outline-none focus:bg-black/[0.03] px-0.5 py-0 transition-colors ${className} ${inputClassName}`}
    />
  );
};
