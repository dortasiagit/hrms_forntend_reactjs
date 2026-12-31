import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Eye, EyeOff, X } from 'lucide-react';
import FieldCalendar from './FieldCalendar.jsx';
import FieldSelect from './FieldSelect.jsx';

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
  ref,
  prefix,
  ...props
}) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const dateInputRef = useRef(null);
  const [showPwd, setShowPwd] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword ? (showPwd ? 'text' : 'password') : type;
  const fieldName = typeof label === 'string' ? label : props['aria-label'];
  const placeholder = props.placeholder ?? ({
    email: 'name@example.com',
    tel: 'Enter a phone number with country code',
    url: 'https://example.com',
    search: 'Type to search',
  }[type] || (fieldName ? `Enter ${fieldName}` : 'Enter a value'));
  const guidance = hint || (type === 'date' && !props.readOnly && !props.disabled
    ? 'Type a date or use the calendar.' : '');
  const messageId = error || guidance ? `${fieldId}-message` : undefined;

  return (
    <div className={`xp-field ${className}`}>
      {label && (
        <label htmlFor={fieldId} className="xp-label">
          {label} {required && <span className="xp-req">*</span>}
        </label>
      )}
      <div className={`xp-input-wrap ${error ? 'xp-input-wrap--error' : ''}`}>
        {prefix && <span className="xp-input-prefix" aria-hidden="true">{prefix}</span>}
        {Icon && <Icon size={16} className="xp-input-icon" />}
        <input id={fieldId} type={inputType} className="xp-input" required={required} {...props}
          placeholder={type === 'date' ? undefined : placeholder}
          aria-describedby={[props['aria-describedby'], messageId].filter(Boolean).join(' ') || undefined}
          ref={type === 'date' ? (node) => {
            dateInputRef.current = node;
            if (typeof ref === 'function') return ref(node);
            if (ref) ref.current = node;
          } : ref} />
        {type === 'date' && (
          <FieldCalendar inputRef={dateInputRef} label={label} disabled={props.disabled || props.readOnly}
            min={props.min} max={props.max} />
        )}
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
      {error && <span id={messageId} className="xp-field-error">{error}</span>}
      {!error && guidance && <span id={messageId} className="xp-field-hint">{guidance}</span>}
    </div>
  );
}

export function SingaporePhoneInput({ value = '', onValueChange, placeholder = 'e.g. 9123 4567', ...props }) {
  function localNumber(phone) {
    return phone.trim().replace(/^\+65\s*/, '').replace(/\D/g, '').slice(0, 8);
  }

  function formatLocal(digits) {
    if (digits.length <= 4) return digits;
    return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  }

  return (
    <Input {...props} type="tel" inputMode="numeric" autoComplete="tel-national"
      aria-description="Singapore country code plus 65" placeholder={placeholder}
      value={formatLocal(localNumber(value))}
      onChange={(event) => {
        const number = localNumber(event.target.value);
        onValueChange(number ? `+65${number}` : '');
      }}
      prefix={<><img src="/flags/sg.svg" alt="" width={20} height={14} /><span>+65</span></>} />
  );
}

const COUNTRY_CODES = [
  { code: 'SG', dial: '+65', label: 'Singapore' },
  { code: 'MY', dial: '+60', label: 'Malaysia' },
  { code: 'IN', dial: '+91', label: 'India' },
  { code: 'ID', dial: '+62', label: 'Indonesia' },
  { code: 'PH', dial: '+63', label: 'Philippines' },
  { code: 'TH', dial: '+66', label: 'Thailand' },
  { code: 'VN', dial: '+84', label: 'Vietnam' },
  { code: 'CN', dial: '+86', label: 'China' },
  { code: 'HK', dial: '+852', label: 'Hong Kong' },
  { code: 'JP', dial: '+81', label: 'Japan' },
  { code: 'KR', dial: '+82', label: 'South Korea' },
  { code: 'AU', dial: '+61', label: 'Australia' },
  { code: 'GB', dial: '+44', label: 'United Kingdom' },
  { code: 'US', dial: '+1', label: 'United States' },
  { code: 'AE', dial: '+971', label: 'UAE' },
];

export function nationalityCountryCode(nationality) {
  const s = String(nationality || '').trim().toLowerCase();
  if (!s) return '';
  if (s.includes('singapore')) return 'SG';
  if (s.includes('malaysia')) return 'MY';
  if (s.includes('india')) return 'IN';
  if (s.includes('indonesia')) return 'ID';
  if (s.includes('philipp') || s.includes('filipino')) return 'PH';
  if (s.includes('thai')) return 'TH';
  if (s.includes('vietnam')) return 'VN';
  if (s.includes('china') || s.includes('chinese')) return 'CN';
  if (s.includes('hong kong')) return 'HK';
  if (s.includes('japan')) return 'JP';
  if (s.includes('korea')) return 'KR';
  if (s.includes('australia')) return 'AU';
  if (s.includes('united kingdom') || s.includes('british') || s === 'uk') return 'GB';
  if (s.includes('united states') || s.includes('american') || s === 'usa' || s === 'us') return 'US';
  if (s.includes('emirates') || s.includes('uae') || s.includes('emirati')) return 'AE';
  return '';
}

export function CountryFlag({ code }) {
  if (code === 'SG') return <img src="/flags/sg.svg" alt="" width={20} height={14} />;
  const flags = {
    MY: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="14" rx="2" fill="#fff" />
        <path d="M0 0h20v2H0zm0 4h20v2H0zm0 4h20v2H0zm0 4h20v2H0z" fill="#cc0001" />
        <rect width="10" height="8" fill="#010066" />
        <circle cx="4.5" cy="4" r="2.2" fill="#ffcc00" />
        <circle cx="5.2" cy="4" r="1.8" fill="#010066" />
      </svg>
    ),
    IN: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="4.67" fill="#ff9933" />
        <rect y="4.67" width="20" height="4.67" fill="#fff" />
        <rect y="9.33" width="20" height="4.67" fill="#138808" />
        <circle cx="10" cy="7" r="1.6" fill="none" stroke="#000080" strokeWidth="0.8" />
      </svg>
    ),
    ID: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="7" fill="#ce1126" />
        <rect y="7" width="20" height="7" fill="#fff" />
      </svg>
    ),
    PH: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="7" fill="#0038a8" />
        <rect y="7" width="20" height="7" fill="#ce1126" />
        <polygon points="0,0 9,7 0,14" fill="#fff" />
        <circle cx="3.3" cy="7" r="1.6" fill="#fcd116" />
      </svg>
    ),
    TH: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="14" fill="#a51931" />
        <rect y="2.3" width="20" height="9.4" fill="#fff" />
        <rect y="4.6" width="20" height="4.8" fill="#2d2a4a" />
      </svg>
    ),
    VN: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="14" fill="#da251d" />
        <polygon points="10,3 11.1,6.2 14.5,6.2 11.8,8.1 12.8,11.3 10,9.4 7.2,11.3 8.2,8.1 5.5,6.2 8.9,6.2" fill="#ffff00" />
      </svg>
    ),
    CN: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="14" fill="#de2910" />
        <polygon points="4,2.2 4.6,4 6.5,4 5,5.1 5.6,6.9 4,5.8 2.4,6.9 3,5.1 1.5,4 3.4,4" fill="#ffde00" />
      </svg>
    ),
    HK: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="14" fill="#de2910" />
        <circle cx="10" cy="7" r="2.6" fill="#fff" />
      </svg>
    ),
    JP: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="14" fill="#fff" />
        <circle cx="10" cy="7" r="3.6" fill="#bc002d" />
      </svg>
    ),
    KR: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="14" fill="#fff" />
        <path d="M10 4a3 3 0 0 1 0 6 3 3 0 0 1 0-6z" fill="#cd2e3a" />
        <path d="M10 7a3 3 0 0 0 0 3 3 3 0 0 0 0-3z" fill="#0047a0" />
      </svg>
    ),
    AU: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="14" fill="#00008b" />
        <rect width="9" height="6" fill="#012169" />
        <path d="M3.8 0h1.4v6H3.8zM0 2.3h9v1.4H0z" fill="#fff" />
        <path d="M4.1 0h.8v6h-.8zM0 2.6h9v.8H0z" fill="#c8102e" />
        <circle cx="15" cy="5" r="1" fill="#fff" />
        <circle cx="14" cy="10" r="1" fill="#fff" />
      </svg>
    ),
    GB: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="14" fill="#012169" />
        <path d="M0 0l20 14M20 0L0 14" stroke="#fff" strokeWidth="2.5" />
        <path d="M0 0l20 14M20 0L0 14" stroke="#c8102e" strokeWidth="1.2" />
        <path d="M8.2 0h3.6v14H8.2zM0 5.2h20v3.6H0z" fill="#fff" />
        <path d="M9 0h2v14H9zM0 6h20v2H0z" fill="#c8102e" />
      </svg>
    ),
    US: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect width="20" height="14" fill="#fff" />
        <path d="M0 0h20v2H0zm0 4h20v2H0zm0 4h20v2H0zm0 4h20v2H0z" fill="#b22234" />
        <rect width="9" height="8" fill="#3c3b6e" />
      </svg>
    ),
    AE: (
      <svg width={20} height={14} viewBox="0 0 20 14" aria-hidden="true">
        <rect x="5" width="15" height="4.67" fill="#00732f" />
        <rect x="5" y="4.67" width="15" height="4.67" fill="#fff" />
        <rect x="5" y="9.33" width="15" height="4.67" fill="#000" />
        <rect width="5" height="14" fill="#ff0000" />
      </svg>
    ),
  };
  return flags[code] || null;
}

export function InternationalPhoneInput({ value = '', onValueChange, ...props }) {
  const matched = [...COUNTRY_CODES]
    .sort((a, b) => b.dial.length - a.dial.length)
    .find((c) => value.trim().startsWith(c.dial));
  const [selectedDial, setSelectedDial] = useState(matched?.dial || '+65');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const activeCountry = COUNTRY_CODES.find((c) => c.dial === (matched?.dial || selectedDial)) || COUNTRY_CODES[0];
  const activeDial = activeCountry.dial;
  const digits = value.trim().startsWith(activeDial)
    ? value.trim().slice(activeDial.length).replace(/\D/g, '').slice(0, 15)
    : value.replace(/\D/g, '').slice(0, 15);

  const formatted = digits.replace(/(\d{4})(?=\d)/g, '$1 ');

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <Input
      {...props}
      type="tel"
      inputMode="numeric"
      autoComplete="tel-national"
      placeholder={props.placeholder || 'Enter phone number'}
      value={formatted}
      onChange={(event) => {
        const nextDigits = event.target.value.replace(/\D/g, '').slice(0, 15);
        onValueChange(nextDigits ? `${activeDial}${nextDigits}` : '');
      }}
      prefix={(
        <div ref={wrapRef} className="xp-country-wrap">
          <button
            type="button"
            className="xp-country-trigger"
            aria-label={`Country code ${activeCountry.label} ${activeDial}`}
            aria-haspopup="listbox"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <CountryFlag code={activeCountry.code} />
            <span>{activeDial}</span>
            <ChevronDown size={13} aria-hidden="true" />
          </button>
          {open && (
            <div className="xp-country-menu" role="listbox" aria-label="Select country code">
              {COUNTRY_CODES.map((c) => {
                const active = c.dial === activeDial;
                return (
                  <button
                    key={c.code}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`xp-country-option${active ? ' is-active' : ''}`}
                    onClick={() => {
                      setSelectedDial(c.dial);
                      if (digits) onValueChange(`${c.dial}${digits}`);
                      setOpen(false);
                    }}
                  >
                    <CountryFlag code={c.code} />
                    <span className="xp-country-name">{c.label}</span>
                    <span className="xp-country-dial">{c.dial}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    />
  );
}

export function Select({ label, id, options = [], error, required, className = '', ...props }) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const showPrompt = props.value === '' && !options.some((opt) =>
    (typeof opt === 'string' ? opt : opt.value) === '');
  return (
    <div className={`xp-field ${className}`}>
      {label && (
        <label htmlFor={fieldId} className="xp-label">
          {label} {required && <span className="xp-req">*</span>}
        </label>
      )}
      <FieldSelect id={fieldId} className={`xp-select ${error ? 'xp-input-wrap--error' : ''}`}
        aria-label={typeof label === 'string' ? label : undefined} required={required} {...props}
        options={[
          ...(showPrompt ? [{ value: '', disabled: true, label: typeof label === 'string' ? `Select ${label}` : 'Select an option' }] : []),
          ...options.map((option) => typeof option === 'string' ? { value: option, label: option } : option),
        ]} />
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
