import React, { useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export default function FieldSelect({ id, options, value, defaultValue, onChange, disabled, required, name, className = '', ...props }) {
  const [localValue, setLocalValue] = useState(defaultValue ?? options[0]?.value ?? '');
  const current = String(value ?? localValue);
  const trigger = useRef(null);
  const menu = useRef(null);
  const native = useRef(null);
  const selected = options.find((option) => String(option.value) === current);

  function openMenu() {
    const bounds = trigger.current.getBoundingClientRect();
    const zoom = trigger.current.currentCSSZoom || Number(getComputedStyle(document.documentElement).zoom) || 1;
    const below = window.innerHeight - bounds.bottom;
    const above = bounds.top;
    const openUp = below < 220 * zoom && above > below;
    Object.assign(menu.current.style, {
      left: `${bounds.left / zoom}px`,
      width: `${bounds.width / zoom}px`,
      top: openUp ? 'auto' : `${bounds.bottom / zoom + 5}px`,
      bottom: openUp ? `${(window.innerHeight - bounds.top) / zoom + 5}px` : 'auto',
      maxHeight: `${Math.min(280, (openUp ? above : below) / zoom - 10)}px`,
    });
    menu.current.showPopover();
    const option = menu.current.querySelector('[aria-selected="true"]:not(:disabled)')
      || menu.current.querySelector('[role="option"]:not(:disabled)');
    option?.focus();
  }

  function selectValue(next) {
    if (String(next) !== current) {
      const setValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setValue.call(native.current, String(next));
      native.current.dispatchEvent(new Event('change', { bubbles: true }));
    }
    menu.current.hidePopover();
    trigger.current.focus();
  }

  function handleMenuKey(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      menu.current.hidePopover();
      trigger.current.focus();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const items = [...menu.current.querySelectorAll('[role="option"]:not(:disabled)')];
    const index = items.indexOf(document.activeElement);
    const next = { Home: 0, End: items.length - 1, ArrowDown: index + 1, ArrowUp: index - 1 }[event.key];
    items[Math.max(0, Math.min(items.length - 1, next))]?.focus();
  }

  if (typeof HTMLElement.prototype.showPopover !== 'function') {
    return <select id={id} className={className} value={value} defaultValue={defaultValue}
      onChange={onChange} disabled={disabled} required={required} name={name} {...props}>
      {options.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
    </select>;
  }

  return (
    <div className="xp-field-select">
      <select className="xp-field-select-native" ref={native} aria-hidden="true" tabIndex={-1}
        name={name} required={required} disabled={disabled} value={current}
        onInvalid={() => trigger.current.focus()}
        onChange={(event) => { setLocalValue(event.target.value); onChange?.(event); }}>
        {options.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
      </select>
      <button type="button" id={id} ref={trigger} disabled={disabled}
        className={`${className} xp-field-select-trigger`} aria-haspopup="listbox"
        aria-controls={`${id}-menu`} aria-expanded="false" {...props}
        onClick={() => menu.current.matches(':popover-open') ? menu.current.hidePopover() : openMenu()}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!menu.current.matches(':popover-open')) openMenu();
          }
        }}>
        <span>{selected?.label ?? 'Select an option'}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      <div id={`${id}-menu`} className="xp-field-select-menu" ref={menu} popover="auto" role="listbox"
        aria-label={props['aria-label'] || 'Options'} onKeyDown={handleMenuKey}
        onToggle={(event) => trigger.current?.setAttribute('aria-expanded', String(event.newState === 'open'))}>
        {options.map((option) => {
          const active = String(option.value) === current;
          return <button type="button" role="option" key={option.value} aria-selected={active}
            disabled={option.disabled} tabIndex={-1} onClick={() => selectValue(option.value)}>
            {option.icon && <option.icon size={15} aria-hidden="true" />}
            <span>{option.label}</span>{active && <Check size={15} aria-hidden="true" />}
          </button>;
        })}
      </div>
    </div>
  );
}
