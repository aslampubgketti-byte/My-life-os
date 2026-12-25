import React, {useEffect, useRef, useState} from 'react';
import {Check, ChevronDown, Loader2, Search, X} from 'lucide-react';

/* =========================================================================
   SURFACES, CONTAINERS & OVERLAYS
   ========================================================================= */

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'subtle';
  interactive?: boolean;
  blur?: boolean;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  variant = 'default',
  interactive = false,
  blur = false,
  className = '',
  children,
  ...rest
}) => {
  const variantCls =
    variant === 'elevated'
      ? 'glass-elevated rounded-[20px]'
      : variant === 'subtle'
      ? 'glass-surface-subtle rounded-[18px]'
      : 'glass-card';
  const blurCls = blur && variant === 'default' ? 'glass-blur-subtle' : '';
  const interactiveCls = interactive
    ? 'transition-transform duration-150 hover:border-[var(--lg-border-strong)] active:scale-[0.99] cursor-pointer'
    : '';
  return (
    <div className={`${variantCls} ${blurCls} ${interactiveCls} ${className}`} {...rest}>
      {children}
    </div>
  );
};

export interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const sizeCls =
    size === 'sm'
      ? 'min-h-[38px] px-3 py-1.5 text-xs rounded-xl gap-1.5'
      : size === 'lg'
      ? 'min-h-[50px] px-6 py-3 text-sm rounded-2xl gap-2.5'
      : 'min-h-[44px] px-4 py-2.5 text-sm rounded-[14px] gap-2';
  const varCls =
    variant === 'primary'
      ? 'glass-btn-primary'
      : variant === 'secondary'
      ? 'glass-btn-secondary'
      : variant === 'danger'
      ? 'glass-btn-danger'
      : 'glass-btn-ghost';
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${sizeCls} ${varCls} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 glass-spinner shrink-0" />}
      {children}
    </button>
  );
};

export interface GlassIconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'ghost' | 'secondary' | 'primary';
  size?: 'sm' | 'md';
  label: string;
}

export const GlassIconButton: React.FC<GlassIconButtonProps> = ({
  variant = 'ghost',
  size = 'md',
  label,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const sz = size === 'sm' ? 'w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl' : 'w-11 h-11 min-w-[44px] min-h-[44px] rounded-[14px]';
  const varCls =
    variant === 'primary'
      ? 'glass-btn-primary'
      : variant === 'secondary'
      ? 'glass-btn-secondary'
      : 'glass-btn-ghost';
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-45 ${sz} ${varCls} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

export interface GlassNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{className?: string}>;
  active?: boolean;
}

export const GlassNavigationBar: React.FC<{
  items: GlassNavItem[];
  onSelect: (id: string) => void;
  ariaLabel?: string;
  className?: string;
}> = ({items, onSelect, ariaLabel = 'Primary navigation', className = ''}) => {
  return (
    <nav
      aria-label={ariaLabel}
      className={`glass-chrome rounded-[24px] p-1.5 ${className}`}
    >
      <div className="grid gap-1" style={{gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`}}>
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={item.active ? 'page' : undefined}
              className={`min-h-[48px] px-1 rounded-[18px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-all duration-150 cursor-pointer ${
                item.active
                  ? 'bg-[var(--lg-accent-soft)] text-[var(--lg-accent)] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                  : 'text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] hover:bg-[var(--lg-surface-subtle)]'
              }`}
            >
              <Icon className={`w-[19px] h-[19px] transition-transform duration-150 ${item.active ? 'scale-105' : ''}`} />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export interface GlassTabOption {
  id: string;
  label: string;
  icon?: React.ComponentType<{className?: string}>;
}

export const GlassTabBar: React.FC<{
  tabs: GlassTabOption[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}> = ({tabs, activeId, onChange, className = ''}) => (
  <div
    role="tablist"
    className={`inline-flex items-center gap-1 p-1 rounded-[16px] glass-surface-subtle overflow-x-auto max-w-full no-scrollbar ${className}`}
  >
    {tabs.map((tab) => {
      const Icon = tab.icon;
      const active = tab.id === activeId;
      return (
        <button
          key={tab.id}
          role="tab"
          aria-selected={active}
          type="button"
          onClick={() => onChange(tab.id)}
          className={`min-h-[38px] px-3.5 rounded-[12px] inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
            active
              ? 'bg-[var(--lg-bg-secondary)] text-[var(--lg-text)] shadow-[0_1px_0_var(--lg-highlight)_inset,0_2px_8px_-2px_rgba(0,0,0,0.22)] border border-[var(--lg-border)]'
              : 'text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)]'
          }`}
        >
          {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
          <span>{tab.label}</span>
        </button>
      );
    })}
  </div>
);

export const GlassBottomSheet: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({open, title, onClose, children}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center glass-scrim sm:items-center sm:p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-t-[28px] sm:rounded-[24px] glass-elevated animate-sheet-up pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--lg-border-strong)] mx-auto mt-3 mb-1 shrink-0" />
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[var(--lg-border)] shrink-0">
          <h3 className="text-base font-semibold text-[var(--lg-text)] truncate">{title}</h3>
          <GlassIconButton label="Close" size="sm" onClick={onClose}>
            <X className="w-4 h-4" />
          </GlassIconButton>
        </div>
        <div className="p-5 overflow-y-auto space-y-4">{children}</div>
      </div>
    </div>
  );
};

export const GlassDialog: React.FC<{
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm?: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}> = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = false,
  onConfirm,
  onCancel,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center glass-scrim p-4 animate-fade-in"
      onClick={onCancel}
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-sm rounded-[24px] glass-elevated p-5 space-y-4 animate-dialog-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1.5">
          <h3 className="text-base font-semibold text-[var(--lg-text)]">{title}</h3>
          {description && (
            <p className="text-sm text-[var(--lg-text-secondary)] leading-relaxed">{description}</p>
          )}
        </div>
        {children}
        {(cancelLabel || confirmLabel) && (
          <div className="flex items-center justify-end gap-2 pt-1">
            {cancelLabel && (
              <GlassButton variant="ghost" size="sm" onClick={onCancel}>
                {cancelLabel}
              </GlassButton>
            )}
            {confirmLabel && onConfirm && (
              <GlassButton variant={destructive ? 'danger' : 'primary'} size="sm" onClick={onConfirm}>
                {confirmLabel}
              </GlassButton>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================================
   FORM CONTROLS & INPUTS
   ========================================================================= */

export const GlassInput: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & {label?: string; error?: string}
> = ({label, error, className = '', id, ...rest}) => (
  <div className="w-full">
    {label && (
      <label htmlFor={id} className="block text-xs font-medium text-[var(--lg-text-secondary)] mb-1.5">
        {label}
      </label>
    )}
    <input
      id={id}
      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-[14px] glass-input text-sm ${className}`}
      {...rest}
    />
    {error && <p className="mt-1 text-xs text-[var(--lg-danger)]">{error}</p>}
  </div>
);

export const GlassSearchBar: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onClear?: () => void;
  className?: string;
  autoFocus?: boolean;
}> = ({value, onChange, placeholder = 'Search...', onClear, className = '', autoFocus}) => (
  <div className={`relative w-full ${className}`}>
    <Search className="w-4 h-4 text-[var(--lg-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      autoFocus={autoFocus}
      className="w-full min-h-[44px] pl-10 pr-9 rounded-[14px] glass-input text-sm"
    />
    {value && (
      <button
        type="button"
        onClick={() => (onClear ? onClear() : onChange(''))}
        aria-label="Clear search"
        className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--lg-text-muted)] hover:text-[var(--lg-text)] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);

export interface GlassDropdownOption {
  value: string;
  label: string;
}

export const GlassDropdown: React.FC<{
  value: string;
  options: GlassDropdownOption[];
  onChange: (value: string) => void;
  label?: string;
  className?: string;
}> = ({value, options, onChange, label, className = ''}) => (
  <div className={`w-full ${className}`}>
    {label && <label className="block text-xs font-medium text-[var(--lg-text-secondary)] mb-1.5">{label}</label>}
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-[44px] pl-3.5 pr-9 rounded-[14px] glass-input text-sm appearance-none cursor-pointer"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-[var(--lg-bg-secondary)] text-[var(--lg-text)]">
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown className="w-4 h-4 text-[var(--lg-text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
    </div>
  </div>
);

export const GlassSlider: React.FC<{
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  label?: string;
  valueLabel?: string;
  disabled?: boolean;
  className?: string;
}> = ({value, min = 0, max = 100, step = 1, onChange, label, valueLabel, disabled, className = ''}) => (
  <div className={`w-full space-y-1.5 ${className}`}>
    {(label || valueLabel) && (
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[var(--lg-text-secondary)]">{label}</span>
        {valueLabel && <span className="font-semibold tabular-nums text-[var(--lg-accent)]">{valueLabel}</span>}
      </div>
    )}
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full glass-range accent-[var(--lg-accent)] disabled:opacity-40 cursor-pointer"
    />
  </div>
);

export const GlassSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}> = ({checked, onChange, label, description, disabled}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className="w-full flex items-center justify-between gap-3 text-left cursor-pointer disabled:opacity-45"
  >
    {(label || description) && (
      <span className="min-w-0">
        {label && <span className="block text-sm font-medium text-[var(--lg-text)]">{label}</span>}
        {description && <span className="block text-xs text-[var(--lg-text-secondary)]">{description}</span>}
      </span>
    )}
    <span
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-150 ${
        checked
          ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)]'
          : 'bg-[var(--lg-surface-hover)] border-[var(--lg-border-strong)]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-150 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </span>
  </button>
);

export const GlassCheckbox: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  ariaLabel?: string;
  className?: string;
}> = ({checked, onChange, label, ariaLabel, className = ''}) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={ariaLabel || label}
    onClick={() => onChange(!checked)}
    className={`inline-flex items-center gap-2.5 text-left cursor-pointer ${className}`}
  >
    <span
      className={`w-6 h-6 min-w-[24px] min-h-[24px] rounded-lg border flex items-center justify-center transition-all duration-150 ${
        checked
          ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)] shadow-[0_2px_8px_-2px_var(--lg-accent)]'
          : 'glass-surface-subtle border-[var(--lg-border-strong)]'
      }`}
    >
      {checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
    </span>
    {label && <span className="text-sm text-[var(--lg-text)]">{label}</span>}
  </button>
);

/* =========================================================================
   PROGRESS, FEEDBACK, MENUS & TOOLTIPS
   ========================================================================= */

export const GlassProgressBar: React.FC<{
  value: number;
  max?: number;
  height?: number;
  color?: string;
  className?: string;
}> = ({value, max = 100, height = 7, color, className = ''}) => {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`w-full rounded-full bg-[var(--lg-surface-hover)] overflow-hidden ${className}`}
      style={{height}}
    >
      <div
        className="h-full rounded-full transition-all duration-300 ease-out"
        style={{
          width: `${pct}%`,
          backgroundColor: color || 'var(--lg-accent)',
        }}
      />
    </div>
  );
};

export const GlassProgressRing: React.FC<{
  percent: number;
  size?: number;
  stroke?: number;
  label?: string;
}> = ({percent, size = 84, stroke = 7, label}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (clamped / 100) * circ;
  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{width: size, height: size}}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label || `${clamped}%`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--lg-surface-hover)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--lg-accent)"
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          className="transition-all duration-300 ease-out"
        />
      </svg>
      <span className="absolute text-sm font-semibold tabular-nums text-[var(--lg-text)]">
        {Math.round(clamped)}%
      </span>
    </div>
  );
};

export const GlassToast: React.FC<{
  message: string | null;
  tone?: 'accent' | 'danger' | 'neutral';
  className?: string;
}> = ({message, tone = 'accent', className = ''}) => {
  if (!message) return null;
  const toneCls =
    tone === 'danger'
      ? 'border-red-500/40 text-red-500'
      : tone === 'accent'
      ? 'border-[var(--lg-accent-border)] text-[var(--lg-text)]'
      : 'text-[var(--lg-text)]';
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-16 lg:top-5 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-[60] px-4 py-3 rounded-[16px] glass-elevated text-xs font-medium flex items-center gap-2.5 animate-sheet-up ${toneCls} ${className}`}
    >
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{backgroundColor: tone === 'danger' ? 'var(--lg-danger)' : 'var(--lg-accent)'}}
      />
      <span className="leading-snug">{message}</span>
    </div>
  );
};

export const GlassTooltip: React.FC<{
  content: string;
  children: React.ReactNode;
}> = ({content, children}) => {
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2.5 py-1.5 rounded-lg glass-elevated text-[11px] font-medium text-[var(--lg-text)] whitespace-nowrap z-50 animate-fade-in"
        >
          {content}
        </span>
      )}
    </span>
  );
};

export interface GlassMenuItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{className?: string}>;
  destructive?: boolean;
  onSelect: () => void;
}

export const GlassMenu: React.FC<{
  trigger: React.ReactNode;
  items: GlassMenuItem[];
  align?: 'left' | 'right';
}> = ({trigger, items, align = 'right'}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative inline-flex">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div
          role="menu"
          className={`absolute top-full mt-2 min-w-[180px] p-1.5 rounded-[18px] glass-elevated z-50 animate-dialog-in ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                role="menuitem"
                type="button"
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={`w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-left transition-colors cursor-pointer ${
                  item.destructive
                    ? 'text-[var(--lg-danger)] hover:bg-[var(--lg-danger-soft)]'
                    : 'text-[var(--lg-text)] hover:bg-[var(--lg-surface-hover)]'
                }`}
              >
                {Icon && <Icon className="w-4 h-4 shrink-0" />}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const GlassLoadingIndicator: React.FC<{
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({label, size = 'md', className = ''}) => {
  const dim = size === 'sm' ? 'w-4 h-4 border-2' : size === 'lg' ? 'w-9 h-9 border-[3px]' : 'w-6 h-6 border-2';
  return (
    <div role="status" className={`inline-flex flex-col items-center justify-center gap-2.5 ${className}`}>
      <span
        className={`${dim} rounded-full border-[var(--lg-surface-hover)] border-t-[var(--lg-accent)] glass-spinner`}
        aria-hidden="true"
      />
      {label && <span className="text-xs font-medium text-[var(--lg-text-secondary)]">{label}</span>}
    </div>
  );
};
