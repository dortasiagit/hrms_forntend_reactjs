import React, { useId, useRef, useState } from 'react';
import { addMonths, format, parseISO } from 'date-fns';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, index) => ({
  month: String(index + 1).padStart(2, '0'),
  short: format(new Date(2000, index, 1), 'MMM'),
  label: format(new Date(2000, index, 1), 'MMMM'),
}));

export default function MonthPicker({ value, onChange, label }) {
  const id = useId();
  const picker = useRef(null);
  const trigger = useRef(null);
  const pill = useRef(null);
  const [year, setYear] = useState(Number(value.slice(0, 4)));
  const [open, setOpen] = useState(false);
  const date = parseISO(value);

  function togglePicker() {
    const menu = picker.current;
    if (open) {
      menu.hidePopover();
      return;
    }
    setYear(date.getFullYear());
    const rect = pill.current.getBoundingClientRect();
    const zoom = pill.current.currentCSSZoom || Number(getComputedStyle(document.documentElement).zoom) || 1;
    const width = Math.min(264, window.innerWidth / zoom - 16);
    const below = (window.innerHeight - rect.bottom) / zoom;
    const above = rect.top / zoom;
    const opensUp = below < 250 && above > below;
    Object.assign(menu.style, {
      width: `${width}px`,
      left: `${Math.max(8, Math.min(rect.right / zoom - width, window.innerWidth / zoom - width - 8))}px`,
      top: opensUp ? 'auto' : `${rect.bottom / zoom + 6}px`,
      bottom: opensUp ? `${(window.innerHeight - rect.top) / zoom + 6}px` : 'auto',
      maxHeight: `${Math.max(96, (opensUp ? above : below) - 12)}px`,
    });
    menu.showPopover();
    requestAnimationFrame(() => {
      if (menu.matches(':popover-open')) menu.querySelector('[aria-pressed="true"]')?.focus();
    });
  }

  function chooseMonth(month) {
    onChange(`${year}-${month}`);
    picker.current.hidePopover();
    trigger.current.focus();
  }

  return (
    <div className="xp-month-control">
      <div className="xp-month-pill" ref={pill} role="group" aria-label={label}>
        <button type="button" aria-label="Previous month" onClick={() => onChange(format(addMonths(date, -1), 'yyyy-MM'))}>
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <button type="button" className="xp-month-trigger" ref={trigger} aria-haspopup="dialog"
          aria-controls={id} aria-expanded={open} onClick={togglePicker}>
          <span>{format(date, 'MMMM, yyyy')}</span><ChevronDown size={14} aria-hidden="true" />
        </button>
        <button type="button" aria-label="Next month" onClick={() => onChange(format(addMonths(date, 1), 'yyyy-MM'))}>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
      <div id={id} ref={picker} className="xp-month-menu" popover="auto" role="dialog" aria-label={label}
        onToggle={(event) => setOpen(event.newState === 'open')}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            picker.current.hidePopover();
            trigger.current.focus();
          }
        }}>
        <div className="xp-month-menu-year">
          <button type="button" aria-label="Previous year" onClick={() => setYear((current) => current - 1)}><ChevronLeft size={16} /></button>
          <strong aria-live="polite">{year}</strong>
          <button type="button" aria-label="Next year" onClick={() => setYear((current) => current + 1)}><ChevronRight size={16} /></button>
        </div>
        <div className="xp-month-menu-grid">
          {MONTH_OPTIONS.map(({ month, short, label: monthLabel }) => (
            <button type="button" key={month} aria-label={`${monthLabel} ${year}`}
              aria-pressed={value === `${year}-${month}`} onClick={() => chooseMonth(month)}>{short}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
