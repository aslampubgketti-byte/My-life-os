import React, {useContext, useEffect, useId, useLayoutEffect, useRef, useState} from 'react';
import {ArrowLeft, Check, ChevronDown, Loader2, Search, X} from 'lucide-react';
import {Language} from '../../types';
import {copy} from '../../lib/i18n';

/**
 * Distributes the active app language from App.tsx into shared UI primitives
 * so default placeholders and ARIA labels reuse src/lib/i18n.ts copy[lang] without lag.
 */
export const GlassLanguageContext = React.createContext<Language>('uz');

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const activeDialogStack: {token: symbol; containerRef: React.RefObject<HTMLElement | null>}[] = [];
let savedBodyOverflow: string | null = null;

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    return el.offsetParent !== null || el === document.activeElement || el.getClientRects().length > 0;
  });
}

/**
 * Shared accessible modal hook supporting stacked dialogs, Escape dismissal
 * (topmost only, respecting preventDefault), Tab focus trapping, focus restoration,
 * and reference-counted body scroll locking.
 */
export function useDialogA11y({
  open,
  onClose,
  containerRef,
  allowEscape = true,
  restoreFocus = true,
}: {
  open: boolean;
  onClose: () => void;
  containerRef: React.RefObject<HTMLElement | null>;
  allowEscape?: boolean;
  restoreFocus?: boolean;
}) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const token = Symbol('dialog');
    const prevFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (activeDialogStack.length === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeDialogStack.push({token, containerRef});

    const isTopmost = () => activeDialogStack[activeDialogStack.length - 1]?.token === token;

    const rafId = window.requestAnimationFrame(() => {
      if (!isTopmost()) return;
      const container = containerRef.current;
      if (!container) return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && container.contains(active)) return;
      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        container.focus();
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isTopmost()) return;
      const container = containerRef.current;

      if (e.key === 'Escape' && allowEscape && !e.defaultPrevented) {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab' && container) {
        const focusables = getFocusableElements(container);
        if (focusables.length === 0) {
          e.preventDefault();
          container.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (e.shiftKey) {
          if (active === first || !container.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !container.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      const idx = activeDialogStack.findIndex((entry) => entry.token === token);
      if (idx !== -1) activeDialogStack.splice(idx, 1);

      if (activeDialogStack.length === 0 && savedBodyOverflow !== null) {
        document.body.style.overflow = savedBodyOverflow;
        savedBodyOverflow = null;
      }

      if (restoreFocus && prevFocused) {
        window.requestAnimationFrame(() => {
          const topEntry = activeDialogStack[activeDialogStack.length - 1];
          if (!topEntry) {
            if (prevFocused.isConnected) prevFocused.focus();
            return;
          }
          const topContainer = topEntry.containerRef.current;
          if (!topContainer) return;
          if (prevFocused.isConnected && topContainer.contains(prevFocused)) {
            prevFocused.focus();
            return;
          }
          const focusables = getFocusableElements(topContainer);
          if (focusables.length > 0) focusables[0].focus();
          else topContainer.focus();
        });
      }
    };
  }, [open, allowEscape, restoreFocus, containerRef]);
}

/* =========================================================================
   MOTION HOOKS (zero-dependency, reduced-motion aware)
   ========================================================================= */

/**
 * Keeps a conditionally rendered overlay mounted during its exit animation.
 */
export function usePresence(open: boolean, exitDurationMs = 180): {rendered: boolean; closing: boolean} {
  const [rendered, setRendered] = useState(open);

  useEffect(() => {
    if (open) {
      setRendered(true);
      return;
    }
    const timer = window.setTimeout(() => setRendered(false), exitDurationMs);
    return () => window.clearTimeout(timer);
  }, [open, exitDurationMs]);

  return {rendered, closing: !open && rendered};
}

/**
 * Tracks a single sliding indicator rect inside a tab/nav bar using GPU translate3d.
 */
function useSlidingIndicator<T extends HTMLElement>(activeKey: string | number) {
  const containerRef = useRef<T | null>(null);
  const itemRefs = useRef<Map<string | number, HTMLElement>>(new Map());
  const [rect, setRect] = useState<{x: number; y: number; w: number; h: number} | null>(null);

  const measure = () => {
    const container = containerRef.current;
    const activeEl = itemRefs.current.get(activeKey);
    if (!container || !activeEl) {
      setRect(null);
      return;
    }
    setRect({
      x: activeEl.offsetLeft,
      y: activeEl.offsetTop,
      w: activeEl.offsetWidth,
      h: activeEl.offsetHeight,
    });
  };

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(container);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey]);

  const register = (key: string | number) => (el: HTMLElement | null) => {
    if (el) itemRefs.current.set(key, el);
    else itemRefs.current.delete(key);
  };

  return {containerRef, rect, register};
}

/* =========================================================================
   SURFACES, CONTAINERS & OVERLAYS
   ========================================================================= */

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'subtle';
  material?: 'l1' | 'l2' | 'l3';
  interactive?: boolean;
  blur?: boolean;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  variant = 'default',
  material,
  interactive = false,
  blur = false,
  className = '',
  children,
  ...rest
}) => {
  const variantCls =
    material === 'l3'
      ? 'celg-l3-hero rounded-[22px]'
      : material === 'l1'
      ? 'celg-l1-satin rounded-[18px]'
      : material === 'l2'
      ? 'celg-l2-optical'
      : variant === 'elevated'
      ? 'glass-elevated rounded-[20px]'
      : variant === 'subtle'
      ? 'glass-surface-subtle rounded-[18px]'
      : 'glass-card';
  const blurCls = blur && variant === 'default' && !material ? 'glass-blur-subtle' : '';
  const interactiveCls = interactive ? 'glass-card-interactive cursor-pointer' : '';
  return (
    <div className={`${variantCls} ${blurCls} ${interactiveCls} ${className}`} {...rest}>
      {children}
    </div>
  );
};

export interface GlassToolbarProps extends React.HTMLAttributes<HTMLElement> {
  scrolled?: boolean;
}

export const GlassToolbar: React.FC<GlassToolbarProps> = ({
  scrolled = false,
  className = '',
  children,
  ...rest
}) => (
  <header
    className={`glass-toolbar ${scrolled ? 'glass-toolbar-scrolled' : ''} ${className}`}
    {...rest}
  >
    {children}
  </header>
);

export interface GlassPlayerProps extends React.HTMLAttributes<HTMLDivElement> {
  progress?: number;
  max?: number;
  variant?: 'dock' | 'expanded';
}

export const GlassPlayer: React.FC<GlassPlayerProps> = ({
  progress,
  max = 100,
  variant = 'dock',
  className = '',
  children,
  ...rest
}) => {
  const pct =
    typeof progress === 'number' && max > 0 ? Math.max(0, Math.min(100, (progress / max) * 100)) : null;
  const radiusCls = variant === 'expanded' ? 'rounded-[28px]' : 'rounded-[22px]';
  return (
    <div className={`glass-player overflow-hidden ${radiusCls} ${className}`} {...rest}>
      {children}
      {pct !== null && (
        <div className="h-[2.5px] w-full bg-[var(--lg-surface-hover)] overflow-hidden" aria-hidden="true">
          <div
            className="h-full w-full origin-left bg-[var(--lg-accent)] transition-transform duration-200 ease-out"
            style={{transform: `scaleX(${pct / 100})`}}
          />
        </div>
      )}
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
  const sz =
    size === 'sm'
      ? 'w-9 h-9 min-w-[36px] min-h-[36px] rounded-full'
      : 'w-11 h-11 min-w-[44px] min-h-[44px] rounded-full';
  const varCls =
    variant === 'primary'
      ? 'glass-btn-primary'
      : variant === 'secondary'
      ? 'glass-btn-secondary lg-droplet'
      : 'glass-btn-ghost hover:border-[var(--lg-border-strong)]';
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
}> = ({items, onSelect, ariaLabel, className = ''}) => {
  const lang = useContext(GlassLanguageContext);
  const resolvedLabel = ariaLabel ?? copy[lang].primaryNav;
  const activeItem = items.find((item) => item.active)?.id ?? '';
  const {containerRef, rect, register} = useSlidingIndicator<HTMLDivElement>(activeItem);

  return (
    <nav aria-label={resolvedLabel} className={`glass-chrome rounded-full p-1.5 ${className}`}>
      <div
        ref={containerRef}
        className="relative grid gap-0.5 min-[360px]:gap-1"
        style={{gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`}}
      >
        {rect && (
          <span
            aria-hidden="true"
            className="lg-droplet pointer-events-none absolute top-0 left-0 rounded-full transition-transform duration-280 ease-[var(--lg-ease-spring)]"
            style={{
              width: rect.w,
              height: rect.h,
              transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`,
            }}
          />
        )}
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              ref={register(item.id)}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={item.active ? 'page' : undefined}
              className={`relative z-10 min-h-[50px] px-0.5 min-[360px]:px-1 rounded-full flex flex-col items-center justify-center gap-0.5 text-[11px] min-[400px]:text-[12px] font-medium transition-colors duration-150 active:scale-95 cursor-pointer ${
                item.active
                  ? 'text-[var(--lg-accent-nav-text)] font-semibold'
                  : 'text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)]'
              }`}
            >
              <Icon
                className={`w-[19px] h-[19px] transition-transform duration-220 ease-[var(--lg-ease-spring)] ${
                  item.active ? 'scale-110 -translate-y-[0.5px]' : ''
                }`}
              />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export const GlassNavigation = GlassNavigationBar;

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
}> = ({tabs, activeId, onChange, className = ''}) => {
  const {containerRef, rect, register} = useSlidingIndicator<HTMLDivElement>(activeId);

  return (
    <div
      ref={containerRef}
      role="tablist"
      className={`relative inline-flex items-center gap-1 p-1 rounded-full glass-surface-subtle overflow-x-auto max-w-full no-scrollbar ${className}`}
    >
      {rect && (
        <span
          aria-hidden="true"
          className="lg-droplet pointer-events-none absolute top-0 left-0 rounded-full transition-transform duration-260 ease-[var(--lg-ease-spring)]"
          style={{
            width: rect.w,
            height: rect.h,
            transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`,
          }}
        />
      )}
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            ref={register(tab.id)}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`relative z-10 min-h-[38px] px-3.5 rounded-full inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 active:scale-[0.97] cursor-pointer ${
              active ? 'text-[var(--lg-text)] font-semibold' : 'text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)]'
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export const GlassCollapsible: React.FC<{
  open: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({open, children, className = ''}) => (
  <div className={`glass-collapsible ${className}`} data-open={open ? 'true' : 'false'}>
    <div className="glass-collapsible-inner">{children}</div>
  </div>
);

export const GlassBottomSheet: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({open, title, onClose, children}) => {
  const lang = useContext(GlassLanguageContext);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const {rendered, closing} = usePresence(open, 190);

  useDialogA11y({open, onClose, containerRef: panelRef});

  if (!rendered) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center glass-scrim sm:items-center sm:p-4 ${
        closing ? 'animate-fade-out' : 'animate-fade-in'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`w-full max-w-lg max-h-[90dvh] flex flex-col rounded-t-[28px] sm:rounded-[24px] glass-elevated pb-safe ${
          closing ? 'animate-sheet-down' : 'animate-sheet-up'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--lg-border-strong)] mx-auto mt-3 mb-1 shrink-0" />
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[var(--lg-border)] shrink-0">
          <h3 id={titleId} className="text-base font-semibold text-[var(--lg-text)] truncate">
            {title}
          </h3>
          <GlassIconButton label={copy[lang].close} size="sm" onClick={onClose}>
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
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const {rendered, closing} = usePresence(open, 170);

  useDialogA11y({open, onClose: onCancel, containerRef: panelRef});

  if (!rendered) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center glass-scrim p-4 ${
        closing ? 'animate-fade-out' : 'animate-fade-in'
      }`}
      onClick={onCancel}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`w-full max-w-sm rounded-[24px] glass-elevated p-5 space-y-4 ${
          closing ? 'animate-dialog-out' : 'animate-dialog-in'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1.5">
          <h3 id={titleId} className="text-base font-semibold text-[var(--lg-text)]">
            {title}
          </h3>
          {description && (
            <p id={descId} className="text-sm text-[var(--lg-text-secondary)] leading-relaxed">
              {description}
            </p>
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
      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-[14px] glass-input text-sm ${
        error ? 'border-[var(--lg-danger)] animate-shake-soft' : ''
      } ${className}`}
      {...rest}
    />
    {error && <p className="mt-1 text-xs text-[var(--lg-danger)] animate-fade-in">{error}</p>}
  </div>
);

export const GlassSearchBar: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onClear?: () => void;
  className?: string;
  autoFocus?: boolean;
}> = ({value, onChange, placeholder, onClear, className = '', autoFocus}) => {
  const lang = useContext(GlassLanguageContext);
  const t = copy[lang];
  const resolvedPlaceholder = placeholder ?? t.search;

  return (
    <div className={`relative w-full ${className}`}>
      <Search className="w-4 h-4 text-[var(--lg-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={resolvedPlaceholder}
        aria-label={resolvedPlaceholder}
        autoFocus={autoFocus}
        className="w-full min-h-[44px] pl-10 pr-9 rounded-[14px] glass-input text-sm"
      />
      {value && (
        <button
          type="button"
          onClick={() => (onClear ? onClear() : onChange(''))}
          aria-label={t.clearSearch}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--lg-text-muted)] hover:text-[var(--lg-text)] absolute right-2 top-1/2 -translate-y-1/2 animate-pop-in cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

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
}> = ({value, min = 0, max = 100, step = 1, onChange, label, valueLabel, disabled, className = ''}) => {
  const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;
  return (
    <div className={`w-full space-y-2 ${className}`}>
      {(label || valueLabel) && (
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[var(--lg-text-secondary)]">{label}</span>
          {valueLabel && <span className="font-semibold tabular-nums text-[var(--lg-accent-text)]">{valueLabel}</span>}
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
        style={{
          background: `linear-gradient(90deg, var(--lg-accent) 0%, var(--lg-accent-secondary) ${pct}%, var(--lg-bg-recess) ${pct}%)`,
        }}
        className="w-full glass-range disabled:opacity-40 cursor-pointer"
      />
    </div>
  );
};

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
      className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-all duration-220 ${
        checked
          ? 'bg-gradient-to-r from-[var(--lg-accent)] to-[var(--lg-accent-secondary)] border-white/60 shadow-[inset_0_1px_1px_rgba(255,255,255,0.52),0_4px_14px_-2px_var(--lg-accent-glow)]'
          : 'bg-[var(--lg-bg-recess)] border-[var(--lg-border-strong)] shadow-[inset_0_2px_6px_rgba(15,23,42,0.18)]'
      }`}
    >
      <span
        className={`lg-droplet inline-block h-6 w-8 transform rounded-full transition-transform duration-220 ease-[var(--lg-ease-spring)] ${
          checked ? 'translate-x-[21px] scale-105' : 'translate-x-[3px]'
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
    className={`inline-flex items-center gap-2.5 text-left active:scale-[0.97] transition-transform cursor-pointer ${className}`}
  >
    <span
      className={`w-6 h-6 min-w-[24px] min-h-[24px] rounded-[9px] border flex items-center justify-center transition-all duration-180 ${
        checked
          ? 'bg-[linear-gradient(180deg,var(--lg-accent-hover)_0%,var(--lg-accent)_100%)] border-white/55 text-[var(--lg-accent-contrast)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_4px_12px_-3px_var(--lg-accent-glow)]'
          : 'lg-droplet hover:border-[var(--lg-accent-border)]'
      }`}
    >
      {checked && <Check className="w-3.5 h-3.5 stroke-[2.8] animate-pop-in" />}
    </span>
    {label && (
      <span className={`text-sm transition-colors ${checked ? 'text-[var(--lg-text)]' : 'text-[var(--lg-text)]'}`}>
        {label}
      </span>
    )}
  </button>
);

/* =========================================================================
   PROGRESS, METRICS, SKELETON, FEEDBACK, MENUS & TOOLTIPS
   ========================================================================= */

export const GlassAnimatedNumber: React.FC<{
  value: number;
  duration?: number;
  format?: (val: number) => string;
  className?: string;
}> = ({value, duration = 420, format = (v) => String(Math.round(v)), className = ''}) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    if (start === end) return;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      prevRef.current = end;
      setDisplay(end);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(start + (end - start) * eased);
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        prevRef.current = end;
        setDisplay(end);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, duration]);

  return <span className={`tabular-nums ${className}`}>{format(display)}</span>;
};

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
      className={`w-full rounded-full bg-[var(--lg-bg-recess)] border border-[var(--lg-border)] shadow-[inset_0_1px_4px_rgba(15,23,42,0.14)] overflow-hidden ${className}`}
      style={{height}}
    >
      <div
        className="h-full w-full origin-left rounded-full transition-transform duration-350 ease-[var(--lg-ease)] shadow-[inset_0_1px_0_rgba(255,255,255,0.55)]"
        style={{
          transform: `scaleX(${pct / 100})`,
          background: color || 'linear-gradient(90deg, var(--lg-accent) 0%, var(--lg-accent-secondary) 100%)',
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
  tone?: 'default' | 'onDark';
}> = ({percent, size = 84, stroke = 7, label, tone = 'default'}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped / 100);
  const isOnDark = tone === 'onDark';
  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{width: size, height: size}}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label || `${Math.round(clamped)}%`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={isOnDark ? 'rgba(255, 255, 255, 0.22)' : 'var(--lg-surface-hover)'}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={isOnDark ? 'var(--color-os-accent-secondary-dark)' : 'var(--lg-accent)'}
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-[stroke-dashoffset] duration-400 ease-[var(--lg-ease)]"
        />
      </svg>
      <GlassAnimatedNumber
        value={clamped}
        format={(v) => `${Math.round(v)}%`}
        className={`absolute text-sm font-semibold ${
          isOnDark ? 'text-[#F5F7F5]' : 'text-[var(--lg-text)]'
        }`}
      />
    </div>
  );
};

export const GlassProgress: React.FC<{
  variant?: 'bar' | 'ring';
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  height?: number;
  color?: string;
  label?: string;
  className?: string;
}> = ({variant = 'bar', value, max = 100, size, stroke, height, color, label, className}) => {
  if (variant === 'ring') {
    const pct = max > 0 ? (value / max) * 100 : 0;
    return <GlassProgressRing percent={pct} size={size} stroke={stroke} label={label} />;
  }
  return <GlassProgressBar value={value} max={max} height={height} color={color} className={className} />;
};

export const GlassSkeleton: React.FC<{
  className?: string;
  rounded?: string;
}> = ({className = 'h-4 w-full', rounded = 'rounded-xl'}) => (
  <div aria-hidden="true" className={`glass-skeleton ${rounded} ${className}`} />
);

export const GlassToast: React.FC<{
  message: string | null;
  tone?: 'accent' | 'danger' | 'neutral';
  className?: string;
}> = ({message, tone = 'accent', className = ''}) => {
  if (!message) return null;
  const toneCls =
    tone === 'danger'
      ? 'border-red-500/40 text-red-500 animate-shake-soft'
      : tone === 'accent'
      ? 'border-[var(--lg-accent-border)] text-[var(--lg-text)] animate-sheet-up'
      : 'text-[var(--lg-text)] animate-sheet-up';
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-[calc(var(--os-header-offset)+0.5rem)] lg:top-[calc(var(--os-safe-top)+1.25rem)] left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-[60] px-4 py-3 rounded-[16px] glass-elevated text-xs font-medium flex items-center gap-2.5 ${toneCls} ${className}`}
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
  disabled?: boolean;
  onSelect: () => void;
}

export const GlassMenu: React.FC<{
  trigger: React.ReactNode;
  items: GlassMenuItem[];
  align?: 'left' | 'right';
  ariaLabel?: string;
}> = ({trigger, items, align = 'right', ariaLabel}) => {
  const [open, setOpen] = useState(false);
  const {rendered, closing} = usePresence(open, 140);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const focusEdgeRef = useRef<'first' | 'last'>('first');
  const menuId = useId();

  const restoreTriggerFocus = () => {
    const triggerEl = wrapRef.current?.querySelector<HTMLElement>(
      'button, [role="button"], a[href], [tabindex="0"]',
    );
    triggerEl?.focus();
  };

  const getEnabledItems = (): HTMLButtonElement[] =>
    menuRef.current
      ? Array.from(menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])'))
      : [];

  useEffect(() => {
    if (!open) return;
    const rafId = window.requestAnimationFrame(() => {
      const enabled = getEnabledItems();
      if (enabled.length === 0) return;
      if (focusEdgeRef.current === 'last') enabled[enabled.length - 1].focus();
      else enabled[0].focus();
    });

    const onDocClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        restoreTriggerFocus();
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const enabled = getEnabledItems();
    if (enabled.length === 0) return;
    const curIdx = enabled.indexOf(document.activeElement as HTMLButtonElement);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = curIdx >= 0 ? (curIdx + 1) % enabled.length : 0;
      enabled[next].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = curIdx >= 0 ? (curIdx - 1 + enabled.length) % enabled.length : enabled.length - 1;
      enabled[prev].focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      enabled[0].focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      enabled[enabled.length - 1].focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const openMenu = (edge: 'first' | 'last' = 'first') => {
    focusEdgeRef.current = edge;
    setOpen(true);
  };

  const triggerNode = React.isValidElement(trigger)
    ? React.cloneElement(trigger as React.ReactElement<Record<string, unknown>>, {
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': rendered ? menuId : undefined,
        onClick: (e: React.MouseEvent) => {
          const orig = (trigger.props as {onClick?: (ev: React.MouseEvent) => void}).onClick;
          orig?.(e);
          if (!e.defaultPrevented) {
            focusEdgeRef.current = 'first';
            setOpen((o) => !o);
          }
        },
        onKeyDown: (e: React.KeyboardEvent) => {
          const orig = (trigger.props as {onKeyDown?: (ev: React.KeyboardEvent) => void}).onKeyDown;
          orig?.(e);
          if (e.defaultPrevented) return;
          if (!open && e.key === 'ArrowDown') {
            e.preventDefault();
            openMenu('first');
          } else if (!open && e.key === 'ArrowUp') {
            e.preventDefault();
            openMenu('last');
          }
        },
      })
    : (
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={rendered ? menuId : undefined}
          onClick={() => {
            focusEdgeRef.current = 'first';
            setOpen((o) => !o);
          }}
          onKeyDown={(e) => {
            if (!open && e.key === 'ArrowDown') {
              e.preventDefault();
              openMenu('first');
            } else if (!open && e.key === 'ArrowUp') {
              e.preventDefault();
              openMenu('last');
            }
          }}
          className="inline-flex items-center cursor-pointer"
        >
          {trigger}
        </button>
      );

  return (
    <div ref={wrapRef} className="relative inline-flex">
      {triggerNode}
      {rendered && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={ariaLabel}
          onKeyDown={handleMenuKeyDown}
          className={`absolute top-full mt-2 min-w-[180px] p-1.5 rounded-[18px] glass-elevated z-50 ${
            closing ? 'animate-menu-out' : 'animate-menu-in'
          } ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                role="menuitem"
                type="button"
                disabled={item.disabled}
                onClick={() => {
                  if (item.disabled) return;
                  setOpen(false);
                  restoreTriggerFocus();
                  item.onSelect();
                }}
                className={`w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-left transition-colors ${
                  item.disabled
                    ? 'opacity-45 cursor-not-allowed'
                    : item.destructive
                    ? 'text-[var(--lg-danger)] hover:bg-[var(--lg-danger-soft)] cursor-pointer'
                    : 'text-[var(--lg-text)] hover:bg-[var(--lg-surface-hover)] cursor-pointer'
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

/* =========================================================================
   STRUCTURAL LAYOUT & HIERARCHY COMPONENTS
   Standardize headers, section titles, KPI tiles, and back breadcrumbs.
   ========================================================================= */

export const GlassBackBar: React.FC<{
  groupLabel?: string;
  currentLabel?: string;
  backLabel?: string;
  onBack: () => void;
  className?: string;
}> = ({groupLabel, currentLabel, backLabel = 'Orqaga', onBack, className = ''}) => (
  <div className={`flex items-center justify-between gap-3 ${className}`}>
    <button
      type="button"
      onClick={onBack}
      className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 -ml-1 rounded-xl glass-btn-ghost text-xs font-medium text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] cursor-pointer shrink-0"
    >
      <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
      <span>{backLabel}</span>
    </button>
    {(groupLabel || currentLabel) && (
      <p className="os-meta truncate text-right">
        {groupLabel && <span>{groupLabel}</span>}
        {groupLabel && currentLabel && <span className="mx-1.5 opacity-50">/</span>}
        {currentLabel && <span className="font-medium text-[var(--lg-text)]">{currentLabel}</span>}
      </p>
    )}
  </div>
);

export const GlassPageHeader: React.FC<{
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}> = ({eyebrow, title, subtitle, actions, className = ''}) => (
  <div className={`flex flex-col sm:flex-row sm:items-end justify-between gap-3 ${className}`}>
    <div className="min-w-0 space-y-1">
      {eyebrow && <p className="os-eyebrow">{eyebrow}</p>}
      <h1 className="os-page-title">{title}</h1>
      {subtitle && <p className="os-meta leading-relaxed">{subtitle}</p>}
    </div>
    {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
  </div>
);

export const GlassSectionHeader: React.FC<{
  title: string;
  count?: number | string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}> = ({title, count, description, action, className = ''}) => (
  <div className={`flex items-center justify-between gap-3 ${className}`}>
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <h2 className="os-section-title truncate">{title}</h2>
        {count !== undefined && (
          <span className="text-xs font-medium tabular-nums text-[var(--lg-text-muted)] shrink-0">
            {count}
          </span>
        )}
      </div>
      {description && <p className="os-meta mt-0.5">{description}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const GlassStatTile: React.FC<{
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  accent?: boolean;
  onClick?: () => void;
  className?: string;
}> = ({label, value, sub, accent = false, onClick, className = ''}) => {
  const inner = (
    <>
      <p className="os-meta truncate">{label}</p>
      <p
        className={`text-xl font-bold tabular-nums tracking-tight mt-1 ${
          accent ? 'text-[var(--lg-accent-text)]' : 'text-[var(--lg-text)]'
        }`}
      >
        {value}
      </p>
      {sub && <p className="text-[11px] text-[var(--lg-text-muted)] tabular-nums mt-0.5 truncate">{sub}</p>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`glass-card glass-card-interactive p-4 text-left w-full cursor-pointer ${className}`}
      >
        {inner}
      </button>
    );
  }
  return <div className={`glass-card p-4 ${className}`}>{inner}</div>;
};

