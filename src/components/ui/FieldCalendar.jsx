import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { addDays, addMonths, addYears, format, isValid, parseISO, startOfMonth } from 'date-fns';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = Array.from({ length: 12 }, (_, month) => format(new Date(2000, month, 1), 'MMMM'));
const MONTHS_SHORT = Array.from({ length: 12 }, (_, month) => format(new Date(2000, month, 1), 'MMM'));

export default function FieldCalendar({ inputRef, label, disabled, min, max }) {
  const triggerRef = useRef(null);
  const dropdownRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState('');
  const [viewMode, setViewMode] = useState('days');
  const [yearPageStart, setYearPageStart] = useState(() => Math.floor(new Date().getFullYear() / 12) * 12);

  const firstYear = Math.min(1900, month.getFullYear(), Number(min?.slice(0, 4)) || 1900);
  const lastYear = Math.max(new Date().getFullYear() + 100, month.getFullYear(), Number(max?.slice(0, 4)) || 0);
  const days = Array.from({ length: 42 }, (_, index) => addDays(month, index - month.getDay()));

  function toggleCalendar() {
    if (open) {
      setOpen(false);
      return;
    }
    const value = inputRef.current?.value || '';
    const date = parseISO(value);
    const baseDate = startOfMonth(isValid(date) ? date : new Date());
    setSelected(value);
    setMonth(baseDate);
    setYearPageStart(Math.floor(baseDate.getFullYear() / 12) * 12);
    setViewMode('days');

    const anchor = triggerRef.current?.closest('.xp-input-wrap') || triggerRef.current;
    if (anchor) {
      const rect = anchor.getBoundingClientRect();
      const dropW = Math.min(320, window.innerWidth - 24);
      const dropH = 315;
      const spaceBelow = window.innerHeight - rect.bottom - 12;
      const top = spaceBelow >= dropH || spaceBelow >= rect.top
        ? rect.bottom + 6
        : Math.max(12, rect.top - dropH - 6);
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - dropW - 12));
      setPos({ top, left });
    }
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e) => {
      if (dropdownRef.current?.contains(e.target) || triggerRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (viewMode !== 'days') {
          setViewMode('days');
        } else {
          setOpen(false);
        }
      }
    };
    const onScrollOrResize = (e) => {
      if (dropdownRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, viewMode]);

  function selectDay(value) {
    const input = inputRef.current;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setValue.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    setOpen(false);
  }

  function handlePrev() {
    if (viewMode === 'years') {
      setYearPageStart((y) => Math.max(firstYear, y - 12));
    } else if (viewMode === 'months') {
      setMonth((m) => addYears(m, -1));
    } else {
      setMonth((m) => addMonths(m, -1));
    }
  }

  function handleNext() {
    if (viewMode === 'years') {
      setYearPageStart((y) => Math.min(lastYear - 11, y + 12));
    } else if (viewMode === 'months') {
      setMonth((m) => addYears(m, 1));
    } else {
      setMonth((m) => addMonths(m, 1));
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="xp-calendar-trigger"
        aria-label={`Open calendar for ${label || 'date'}`}
        aria-haspopup="true"
        aria-expanded={open}
        disabled={disabled}
        onClick={toggleCalendar}
      >
        <CalendarDays size={17} aria-hidden="true" />
      </button>
      {open && createPortal(
        <div
          ref={dropdownRef}
          className="xp-field-calendar"
          style={{ top: pos.top, left: pos.left }}
          role="dialog"
          aria-label={`Choose ${label || 'date'}`}
        >
          <div className="xp-calendar-navigation">
            <div className="xp-calendar-month-year">
              <button
                type="button"
                className={`xp-calendar-pill-btn${viewMode === 'months' ? ' is-active' : ''}`}
                onClick={() => setViewMode((v) => (v === 'months' ? 'days' : 'months'))}
                aria-expanded={viewMode === 'months'}
              >
                <span>{MONTHS[month.getMonth()]}</span>
                <ChevronDown size={13} className="xp-calendar-pill-arrow" aria-hidden="true" />
              </button>
              <span className="xp-calendar-divider" aria-hidden="true" />
              <button
                type="button"
                className={`xp-calendar-pill-btn${viewMode === 'years' ? ' is-active' : ''}`}
                onClick={() => {
                  setYearPageStart(Math.floor(month.getFullYear() / 12) * 12);
                  setViewMode((v) => (v === 'years' ? 'days' : 'years'));
                }}
                aria-expanded={viewMode === 'years'}
              >
                <span>{month.getFullYear()}</span>
                <ChevronDown size={13} className="xp-calendar-pill-arrow" aria-hidden="true" />
              </button>
            </div>
            <div className="xp-calendar-nav-arrows">
              <button
                type="button"
                className="xp-icon-btn"
                aria-label={viewMode === 'years' ? 'Previous years' : viewMode === 'months' ? 'Previous year' : 'Previous month'}
                onClick={handlePrev}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="xp-icon-btn"
                aria-label={viewMode === 'years' ? 'Next years' : viewMode === 'months' ? 'Next year' : 'Next month'}
                onClick={handleNext}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {viewMode === 'months' && (
            <div className="xp-calendar-picker-grid" role="listbox" aria-label="Select month">
              {MONTHS_SHORT.map((name, index) => {
                const isSelected = index === month.getMonth();
                return (
                  <button
                    key={name}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`xp-calendar-picker-cell${isSelected ? ' is-selected' : ''}`}
                    onClick={() => {
                      setMonth(new Date(month.getFullYear(), index, 1));
                      setViewMode('days');
                    }}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          )}

          {viewMode === 'years' && (
            <div className="xp-calendar-picker-grid" role="listbox" aria-label="Select year">
              {Array.from({ length: 12 }, (_, idx) => yearPageStart + idx).map((yr) => {
                const isSelected = yr === month.getFullYear();
                const outOfRange = yr < firstYear || yr > lastYear;
                return (
                  <button
                    key={yr}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={outOfRange}
                    className={`xp-calendar-picker-cell${isSelected ? ' is-selected' : ''}`}
                    onClick={() => {
                      setMonth(new Date(yr, month.getMonth(), 1));
                      setViewMode('days');
                    }}
                  >
                    {yr}
                  </button>
                );
              })}
            </div>
          )}

          {viewMode === 'days' && (
            <div className="xp-calendar-grid">
              {WEEKDAYS.map((day) => <span key={day} aria-hidden="true">{day}</span>)}
              {days.map((date) => {
                const day = format(date, 'yyyy-MM-dd');
                return (
                  <button
                    type="button"
                    key={day}
                    aria-label={format(date, 'EEEE, MMMM d, yyyy')}
                    aria-pressed={day === selected}
                    data-outside={date.getMonth() !== month.getMonth() || undefined}
                    disabled={(min && day < min) || (max && day > max)}
                    onClick={() => selectDay(day)}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  );
}
