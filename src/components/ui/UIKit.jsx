import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff, X } from 'lucide-react';

const AVATAR_GRADIENTS = [
  'linear-gradient(135deg, #0a84ff, #2563eb)',
  'linear-gradient(135deg, #0ea5e9, #0284c7)',
  'linear-gradient(135deg, #10b981, #059669)',
  'linear-gradient(135deg, #6366f1, #4f46e5)',
  'linear-gradient(135deg, #8b5cf6, #7c3aed)',
  'linear-gradient(135deg, #f59e0b, #d97706)',
  'linear-gradient(135deg, #ec4899, #db2777)',
];

function getAvatarGradient(name = '') {
  let hash = 0;
  const s = String(name);
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  className = '',
  disabled,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`xp-btn xp-btn--${variant} xp-btn--${size} ${fullWidth ? 'xp-btn--full' : ''} ${className}`}
      {...props}
    >
      {loading && <span className="xp-btn-spinner" />}
      {children}
    </button>
  );
}

export function Input({
  label,
  id,
  type = 'text',
  error,
  hint,
  icon: Icon,
  required,
  className = '',
  ...props
}) {
  const [showPwd, setShowPwd] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword ? (showPwd ? 'text' : 'password') : type;

  return (
    <div className={`xp-field ${className}`}>
      {label && (
        <label htmlFor={id} className="xp-label">
          {label} {required && <span className="xp-req">*</span>}
        </label>
      )}
      <div className={`xp-input-wrap ${error ? 'xp-input-wrap--error' : ''}`}>
        {Icon && <Icon size={16} className="xp-input-icon" />}
        <input id={id} type={inputType} className="xp-input" required={required} {...props} />
        {isPassword && (
          <button
            type="button"
            className="xp-eye-btn"
            onClick={() => setShowPwd((v) => !v)}
            aria-label="Toggle password visibility"
          >
            {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {error && <span className="xp-field-error">{error}</span>}
      {!error && hint && <span className="xp-field-hint">{hint}</span>}
    </div>
  );
}

export function Select({ label, id, options = [], error, required, className = '', ...props }) {
  return (
    <div className={`xp-field ${className}`}>
      {label && (
        <label htmlFor={id} className="xp-label">
          {label} {required && <span className="xp-req">*</span>}
        </label>
      )}
      <select id={id} className={`xp-select ${error ? 'xp-input-wrap--error' : ''}`} required={required} {...props}>
        {options.map((opt) => {
          const val = typeof opt === 'string' ? opt : opt.value;
          const lbl = typeof opt === 'string' ? opt : opt.label;
          const dis = typeof opt === 'object' && Boolean(opt.disabled);
          return (
            <option key={val} value={val} disabled={dis}>
              {lbl}
            </option>
          );
        })}
      </select>
      {error && <span className="xp-field-error">{error}</span>}
    </div>
  );
}

export function Badge({ children, tone = 'neutral', className = '' }) {
  return <span className={`xp-badge xp-badge--${tone} ${className}`}>{children}</span>;
}

export function Card({ children, className = '', title, subtitle, action }) {
  return (
    <div className={`xp-card ${className}`}>
      {(title || action) && (
        <div className="xp-card-head">
          <div>
            {title && <h3 className="xp-card-title">{title}</h3>}
            {subtitle && <p className="xp-card-sub">{subtitle}</p>}
          </div>
          {action && <div className="xp-card-action">{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, width = 520 }) {
  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="xp-modal-backdrop" onClick={onClose}>
      <div
        className="xp-modal"
        style={{ maxWidth: width }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="xp-modal-head">
          <div>
            <h3 className="xp-modal-title">{title}</h3>
            {subtitle && <p className="xp-modal-sub">{subtitle}</p>}
          </div>
          <button type="button" className="xp-icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>
        <div className="xp-modal-body">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function Drawer({ open, onClose, title, subtitle, children, width = 520 }) {
  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="xp-modal-backdrop xp-modal-backdrop--drawer" onClick={onClose}>
      <div
        className="xp-drawer"
        style={{ maxWidth: width }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
      >
        <div className="xp-modal-head">
          <div>
            <h3 className="xp-modal-title">{title}</h3>
            {subtitle && <p className="xp-modal-sub">{subtitle}</p>}
          </div>
          <button type="button" className="xp-icon-btn" onClick={onClose} aria-label="Close drawer">
            <X size={18} />
          </button>
        </div>
        <div className="xp-drawer-body">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function Avatar({ name = '?', src, size = 36, color }) {
  const [imgFailed, setImgFailed] = useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const initials = String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={name}
        className="xp-avatar"
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      />
    );
  }
  return (
    <div
      className="xp-avatar xp-avatar--initials"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.36),
        background: color || getAvatarGradient(name),
      }}
    >
      {initials || '?'}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="xp-empty">
      {Icon && (
        <div className="xp-empty-icon">
          <Icon size={28} />
        </div>
      )}
      <h4>{title}</h4>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
