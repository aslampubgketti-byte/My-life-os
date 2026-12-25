import React from 'react';
import {
  GlassBottomSheet,
  GlassCard,
  GlassDialog,
  GlassProgressRing,
} from './glass';

export {
  GlassCard,
  GlassButton,
  GlassIconButton,
  GlassNavigationBar,
  GlassTabBar,
  GlassDialog,
  GlassBottomSheet,
  GlassInput,
  GlassSearchBar,
  GlassDropdown,
  GlassProgressBar,
  GlassProgressRing,
  GlassSlider,
  GlassSwitch,
  GlassCheckbox,
  GlassToast,
  GlassTooltip,
  GlassMenu,
  GlassLoadingIndicator,
} from './glass';

/**
 * Legacy compatibility wrappers mapped directly onto the unified Liquid Glass system
 * so every existing module inherits consistent translucent surfaces, borders, and tokens.
 */
export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <GlassBottomSheet open={open} title={title} onClose={onClose}>
      {children}
    </GlassBottomSheet>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <GlassDialog
      open={open}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      destructive={destructive}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

export function ProgressRing({
  percent,
  size = 80,
  stroke = 7,
}: {
  percent: number;
  size?: number;
  stroke?: number;
}) {
  return <GlassProgressRing percent={percent} size={size} stroke={stroke} />;
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <GlassCard className={className}>{children}</GlassCard>;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-10 px-4 text-center space-y-2">
      <p className="text-sm font-medium text-[var(--lg-text)]">{title}</p>
      {description && (
        <p className="text-xs text-[var(--lg-text-secondary)] max-w-sm mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export const inputCls =
  'w-full min-h-[44px] px-3.5 py-2.5 rounded-[14px] glass-input text-sm';

export const labelCls = 'block text-xs font-medium text-[var(--lg-text-secondary)] mb-1.5';

export const primaryBtnCls =
  'min-h-[44px] px-4 py-2.5 rounded-[14px] glass-btn-primary text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer';

export const secondaryBtnCls =
  'min-h-[44px] px-4 py-2.5 rounded-[14px] glass-btn-secondary text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer';
