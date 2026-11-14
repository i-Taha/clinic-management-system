import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export function Button({ variant = 'primary', className = '', type = 'button', ...rest }: ButtonProps) {
  const variantClass = variant === 'primary' ? '' : ` cms-btn--${variant}`;
  return <button type={type} className={`cms-btn${variantClass} ${className}`.trim()} {...rest} />;
}
