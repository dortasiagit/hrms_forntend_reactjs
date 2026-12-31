import React, { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';

const pad = (value) => String(value).padStart(2, '0');
const TIME_COLUMNS = [
  { key: 'hour', label: 'Hour', options: Array.from({ length: 12 }, (_, index) => pad(index + 1)) },
  { key: 'minute', label: 'Minute', options: Array.from({ length: 60 }, (_, index) => pad(index)) },
  { key: 'period', label: 'AM/PM', options: ['AM', 'PM'] },
];

export function normalizeShiftTime(value) {
  const text = value.trim();
  const typed = /^(0?[1-9]|1[0-2])(?::([0-5]\d))?\s*(AM|PM)$/i.exec(text);
  if (typed) return `${pad(Number(typed[1]) % 12 + (typed[3].toUpperCase() === 'PM' ? 12 : 0))}:${typed[2] || '00'}`;
  return /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(text) ? text : '';
}

function timeParts(value) {
  const time = normalizeShiftTime(value);
  if (!time) return null;
  const hour = Number(time.slice(0, 2));
  return { hour: pad(hour % 12 || 12), minute: time.slice(3, 5), period: hour >= 12 ? 'PM' : 'AM' };
}

export function displayShiftTime(value) {
  const parts = timeParts(value);
  return parts ? `${parts.hour}:${parts.minute} ${parts.period}` : value;
}

export default function TimeField({ id, label, required, value, onChange }) {
  const [draft, setDraft] = useState(null);
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState(null);
  const field = useRef(null);
  const input = useRef(null);
  const menu = useRef(null);
  const supportsPopover = typeof HTMLElement.prototype.showPopover === 'function';

  function closeMenu() {
    if (supportsPopover && menu.current?.matches(':popover-open')) menu.current.hidePopover();
    setOpen(false);
  }

  useEffect(() => {
    input.current?.setCustomValidity(value.trim() && !normalizeShiftTime(value)
      ? 'Enter a time in HH:MM AM/PM format.' : '');
  }, [value]);

  useEffect(() => {
    if (!open) return;
    for (const column of menu.current.querySelectorAll('.xp-time-picker-options')) {
      const active = column.querySelector('[aria-pressed="true"]');
      if (active) column.scrollTop = active.offsetTop - column.offsetTop - column.clientHeight / 3;
    }
  }, [open]);

  function toggleMenu() {
    if (open) {
      closeMenu();
      return;
    }
    setPicker(timeParts(value) ?? { hour: '12', minute: '00', period: 'AM' });
    if (supportsPopover) {
      const bounds = field.current.getBoundingClientRect();
      const zoom = field.current.currentCSSZoom || Number(getComputedStyle(document.documentElement).zoom) || 1;
      const viewportWidth = window.innerWidth / zoom;
      const width = Math.min(Math.max(bounds.width / zoom, 224), viewportWidth - 16);
      const spaceBelow = (window.innerHeight - bounds.bottom) / zoom;
      const spaceAbove = bounds.top / zoom;
      const above = spaceBelow < 250 && spaceAbove > spaceBelow;
      Object.assign(menu.current.style, {
        left: `${Math.max(8, Math.min(bounds.left / zoom, viewportWidth - width - 8))}px`,
        width: `${width}px`,
        top: above ? 'auto' : `${bounds.bottom / zoom + 6}px`,
        bottom: above ? `${(window.innerHeight - bounds.top) / zoom + 6}px` : 'auto',
        maxHeight: `${Math.min(288, Math.max(90, (above ? spaceAbove : spaceBelow) - 10))}px`,
      });
      menu.current.showPopover();
    }
    setOpen(true);
  }

  function applySelection() {
    onChange(normalizeShiftTime(`${picker.hour}:${picker.minute} ${picker.period}`));
    setDraft(null);
    closeMenu();
    input.current?.focus();
  }

  function handleColumnKey(event, column) {
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const index = buttons.indexOf(document.activeElement);
    const next = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: buttons.length - 1 }[event.key];
    const button = buttons[Math.max(0, Math.min(buttons.length - 1, next))];
    setPicker((current) => ({ ...current, [column]: button.value }));
    button.focus();
  }

  return (
    <div className="xp-field xp-time-field">
      <label htmlFor={id} className="xp-label">{label}{required && <span className="xp-req"> *</span>}</label>
      <div className="xp-input-wrap" ref={field}>
        <input id={id} ref={input} type="text" className="xp-input" placeholder="HH:MM AM/PM"
          required={required} value={draft ?? displayShiftTime(value)}
          onChange={(event) => {
            const text = event.target.value;
            setDraft(text);
            onChange(text);
          }}
          onBlur={() => setDraft(null)} />
        <button type="button" className="xp-calendar-trigger" aria-label={`Pick ${label}`}
          aria-haspopup="dialog" aria-controls={`${id}-picker`} aria-expanded={open} onClick={toggleMenu}>
          <Clock size={16} aria-hidden="true" />
        </button>
      </div>

      <div id={`${id}-picker`} ref={menu} className="xp-time-picker" role="dialog" aria-label={`Pick ${label}`}
        popover={supportsPopover ? 'auto' : undefined} hidden={!supportsPopover && !open}
        onToggle={(event) => setOpen(event.newState === 'open')}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            closeMenu();
            input.current?.focus();
          }
        }}>
        {picker && (
          <>
            <div className="xp-time-picker-columns">
              {TIME_COLUMNS.map(({ key, label: columnLabel, options }) => (
                <div key={key}>
                  <span id={`${id}-picker-${key}`}>{columnLabel}</span>
                  <div className="xp-time-picker-options" role="group" aria-labelledby={`${id}-picker-${key}`}
                    onKeyDown={(event) => handleColumnKey(event, key)}>
                    {options.map((option) => (
                      <button key={option} type="button" value={option} tabIndex={picker[key] === option ? 0 : -1}
                        aria-pressed={picker[key] === option}
                        onClick={() => setPicker((current) => ({ ...current, [key]: option }))}>{option}</button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <button type="button" className="xp-btn xp-btn--sm xp-btn--primary xp-time-picker-done" onClick={applySelection}>Done</button>
          </>
        )}
      </div>
    </div>
  );
}
