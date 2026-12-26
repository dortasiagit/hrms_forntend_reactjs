const DECIMAL_REGEX = /^-?\d+(\.\d+)?$/;
const MAX_DECIMALS = 6;

/**
 * Strips all random/non-numeric characters from a latitude or longitude input.
 * Allows only: optional leading '-', digits 0-9, and a single decimal point '.'.
 * Blocks letters (including 'e', 'E'), '+', '°', N/S/E/W, spaces, symbols, and extra dots/minuses.
 */
export function sanitizeCoordinateInput(raw) {
  if (raw == null) return '';
  let str = String(raw);
  // Keep only digits, '.', and '-'
  str = str.replace(/[^0-9.-]/g, '');

  // Keep '-' only if it is at the very beginning
  const isNegative = str.startsWith('-');
  str = str.replace(/-/g, '');

  // Keep only the first decimal point
  const firstDot = str.indexOf('.');
  if (firstDot !== -1) {
    const intPart = str.slice(0, firstDot);
    const fracPart = str.slice(firstDot + 1).replace(/\./g, '').slice(0, MAX_DECIMALS);
    str = `${intPart}.${fracPart}`;
  }

  return isNegative ? `-${str}` : str;
}

/**
 * Handles keydown on a coordinate input so random characters never enter the field.
 */
export function handleCoordinateKeyDown(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowedNav = [
    'Backspace',
    'Delete',
    'Tab',
    'Escape',
    'Enter',
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'Home',
    'End',
  ];
  if (allowedNav.includes(e.key)) return;

  const { value, selectionStart, selectionEnd } = e.target;
  const selected = value.slice(selectionStart ?? 0, selectionEnd ?? 0);

  if (/^[0-9]$/.test(e.key)) {
    const dotIndex = value.indexOf('.');
    if (
      dotIndex !== -1 &&
      selectionStart === selectionEnd &&
      selectionStart > dotIndex &&
      value.length - dotIndex - 1 >= MAX_DECIMALS
    ) {
      e.preventDefault();
    }
    return;
  }

  if (e.key === '.') {
    if (value.includes('.') && !selected.includes('.')) {
      e.preventDefault();
    }
    return;
  }

  if (e.key === '-') {
    const atStart = selectionStart === 0;
    const hasMinusOutsideSelection = value.includes('-') && !selected.includes('-');
    if (!atStart || hasMinusOutsideSelection) {
      e.preventDefault();
    }
    return;
  }

  // Block everything else (letters, e, E, +, °, spaces, punctuation, etc.)
  e.preventDefault();
}

/**
 * Formats a valid coordinate string to fixed decimal places (default 6).
 * Returns empty string for blank values, or the sanitized value if invalid.
 */
export function formatCoordinate(val, decimals = MAX_DECIMALS) {
  const clean = sanitizeCoordinateInput(val);
  if (!clean || clean === '-' || clean === '.' || clean === '-.') return '';
  const normalized = clean.endsWith('.') ? clean.slice(0, -1) : clean;
  if (!DECIMAL_REGEX.test(normalized)) return clean;
  const num = Number(normalized);
  if (!Number.isFinite(num)) return '';
  return num.toFixed(decimals);
}

/**
 * Parses a single pasted coordinate like "1.3521° N" or "103.8198 E" or "1.3521"
 * into a clean 6-decimal string (numbers only), or null if no valid number found.
 */
export function parseSingleCoordinate(text, kind) {
  if (!text) return null;
  const trimmed = String(text).trim();
  const match = trimmed.match(/^\s*([+-]?\d+(?:\.\d+)?)\s*°?\s*([NnSsEeWw])?\s*$/);
  if (!match) return null;

  let num = Number(match[1]);
  const dir = match[2] ? match[2].toUpperCase() : '';
  if (!Number.isFinite(num)) return null;

  if (kind === 'latitude' && (dir === 'E' || dir === 'W')) return null;
  if (kind === 'longitude' && (dir === 'N' || dir === 'S')) return null;

  if (dir === 'S' || dir === 'W') num = -Math.abs(num);
  if (dir === 'N' || dir === 'E') num = Math.abs(num);

  const min = kind === 'latitude' ? -90 : -180;
  const max = kind === 'latitude' ? 90 : 180;
  if (num < min || num > max) return null;

  return num.toFixed(MAX_DECIMALS);
}

/**
 * Parses a pasted coordinate pair such as:
 *   "1.3521, 103.8198"
 *   "1.3521° N, 103.8198° E"
 *   "1.3521 N 103.8198 E"
 *   "1.3521,103.8198"
 * Returns { latitude, longitude } formatted as 6-decimal strings, or null.
 */
export function parseCoordinatePair(text) {
  if (!text) return null;
  const trimmed = String(text).trim();
  const match = trimmed.match(
    /^\s*([+-]?\d+(?:\.\d+)?)\s*°?\s*([NnSs])?\s*(?:,|;|\s)\s*([+-]?\d+(?:\.\d+)?)\s*°?\s*([EeWw])?\s*$/
  );
  if (!match) return null;

  let lat = Number(match[1]);
  const latDir = match[2] ? match[2].toUpperCase() : '';
  let lng = Number(match[3]);
  const lngDir = match[4] ? match[4].toUpperCase() : '';

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (latDir === 'S') lat = -Math.abs(lat);
  if (latDir === 'N') lat = Math.abs(lat);
  if (lngDir === 'W') lng = -Math.abs(lng);
  if (lngDir === 'E') lng = Math.abs(lng);

  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  return {
    latitude: lat.toFixed(MAX_DECIMALS),
    longitude: lng.toFixed(MAX_DECIMALS),
  };
}

export function validateLatitude(val, { required = false } = {}) {
  const s = String(val ?? '').trim();
  if (!s) return required ? 'Latitude is required.' : '';
  if (!DECIMAL_REGEX.test(s)) return 'Latitude must be a decimal number only (e.g. 1.352100).';
  const n = Number(s);
  if (!Number.isFinite(n) || n < -90 || n > 90) return 'Latitude must be between -90 and 90.';
  return '';
}

export function validateLongitude(val, { required = false } = {}) {
  const s = String(val ?? '').trim();
  if (!s) return required ? 'Longitude is required.' : '';
  if (!DECIMAL_REGEX.test(s)) return 'Longitude must be a decimal number only (e.g. 103.819800).';
  const n = Number(s);
  if (!Number.isFinite(n) || n < -180 || n > 180) return 'Longitude must be between -180 and 180.';
  return '';
}

export function isSingaporeCoord(lat, lng) {
  const a = Number(lat);
  const b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return a >= 1.14 && a <= 1.48 && b >= 103.59 && b <= 104.09;
}
