export interface ShortcodeEvalContext {
  now?: Date;
  siteTitle?: string;
  visitorIp?: string;
}

export interface ShortcodeReferenceItem {
  tag: string;
  example: string;
  category: 'Date' | 'Symbol' | 'Site & Visitor';
  description: string;
}

export const SHORTCODE_CATALOG: ShortcodeReferenceItem[] = [
  {
    tag: '[y]',
    example: '[y]',
    category: 'Date',
    description: 'Current 4-digit year (supports format="y" and offset="+1")',
  },
  {
    tag: '[year]',
    example: '[year offset="+1"]',
    category: 'Date',
    description: 'Alias for [y] with optional year offset',
  },
  {
    tag: '[m]',
    example: '[m]',
    category: 'Date',
    description: 'Current month name (supports format="m", "M", "F", "n")',
  },
  {
    tag: '[d]',
    example: '[d]',
    category: 'Date',
    description: 'Current day of month (supports format="d", "j", "l", "D")',
  },
  {
    tag: '[dmy]',
    example: '[dmy format="F j, Y"]',
    category: 'Date',
    description: 'Formatted full date (default d/m/Y, supports format & offset)',
  },
  {
    tag: '[c]',
    example: '[c]',
    category: 'Symbol',
    description: 'Copyright symbol (©)',
  },
  {
    tag: '[cc]',
    example: '[cc]',
    category: 'Symbol',
    description: 'Word "Copyright"',
  },
  {
    tag: '[cy]',
    example: '[cy]',
    category: 'Symbol',
    description: 'Copyright symbol + current year (© 2026)',
  },
  {
    tag: '[cyy]',
    example: '[cyy year="2020"]',
    category: 'Symbol',
    description: 'Copyright year range from launch year to current year',
  },
  {
    tag: '[t] / [r]',
    example: '[t]',
    category: 'Symbol',
    description: 'Registered trademark symbol (®)',
  },
  {
    tag: '[tm]',
    example: '[tm]',
    category: 'Symbol',
    description: 'Unregistered trademark symbol (™)',
  },
  {
    tag: '[sm]',
    example: '[sm]',
    category: 'Symbol',
    description: 'Service mark symbol (℠)',
  },
  {
    tag: '[site_title]',
    example: '[site_title]',
    category: 'Site & Visitor',
    description: 'WordPress site title from Settings -> General',
  },
  {
    tag: '[show_user_ip]',
    example: '[show_user_ip]',
    category: 'Site & Visitor',
    description: 'Validated visitor IP address (REMOTE_ADDR)',
  },
];

const MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function applyDateOffset(baseDate: Date, offsetRaw: string | undefined, defaultUnit: 'year' | 'month' | 'day'): Date {
  const result = new Date(baseDate.getTime());
  if (!offsetRaw) return result;

  const trimmed = offsetRaw.trim().toLowerCase();
  const match = /^([+-]?\d+)\s*(years?|yrs?|y|months?|mos?|days?|d)?$/.exec(trimmed);
  if (!match) return result;

  const amount = Number.parseInt(match[1], 10);
  if (Number.isNaN(amount)) return result;

  const rawUnit = match[2] ?? defaultUnit;
  if (rawUnit.startsWith('y')) {
    result.setFullYear(result.getFullYear() + amount);
  } else if (rawUnit.startsWith('m')) {
    result.setMonth(result.getMonth() + amount);
  } else {
    result.setDate(result.getDate() + amount);
  }
  return result;
}

export function formatPhpDate(date: Date, format: string): string {
  const year = date.getFullYear();
  const monthIdx = date.getMonth();
  const day = date.getDate();
  const dow = date.getDay();

  let out = '';
  for (let i = 0; i < format.length; i++) {
    const ch = format[i];
    if (ch === '\\' && i + 1 < format.length) {
      out += format[i + 1];
      i += 1;
      continue;
    }
    switch (ch) {
      case 'Y':
        out += String(year);
        break;
      case 'y':
        out += String(year).slice(-2);
        break;
      case 'F':
        out += MONTHS_FULL[monthIdx];
        break;
      case 'M':
        out += MONTHS_SHORT[monthIdx];
        break;
      case 'm':
        out += String(monthIdx + 1).padStart(2, '0');
        break;
      case 'n':
        out += String(monthIdx + 1);
        break;
      case 'd':
        out += String(day).padStart(2, '0');
        break;
      case 'j':
        out += String(day);
        break;
      case 'l':
        out += DAYS_FULL[dow];
        break;
      case 'D':
        out += DAYS_SHORT[dow];
        break;
      default:
        out += ch;
    }
  }
  return out;
}

function parseShortcodeAttrs(rawAttrs: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+))/g;
  let match: RegExpExecArray | null = attrRegex.exec(rawAttrs);
  while (match !== null) {
    attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
    match = attrRegex.exec(rawAttrs);
  }
  return attrs;
}

export function evaluateShortcodes(input: string, ctx: ShortcodeEvalContext = {}): string {
  const now = ctx.now ?? new Date();
  const siteTitle = ctx.siteTitle ?? 'Northwind Studio';
  const visitorIp = ctx.visitorIp ?? '203.0.113.42';

  const pattern = /\[([a-z_]+)(?:\s+([^\]]+))?\]/gi;
  return input.replace(pattern, (fullMatch, rawTag: string, rawAttrs?: string) => {
    const tag = rawTag.toLowerCase();
    const attrs = rawAttrs ? parseShortcodeAttrs(rawAttrs) : {};

    switch (tag) {
      case 'y':
      case 'year': {
        const dt = applyDateOffset(now, attrs.offset, 'year');
        const fmt = attrs.format === 'y' ? 'y' : 'Y';
        return formatPhpDate(dt, fmt);
      }
      case 'm': {
        const dt = applyDateOffset(now, attrs.offset, 'month');
        const fmt = attrs.format && /^[FMmn]$/.test(attrs.format) ? attrs.format : 'F';
        return formatPhpDate(dt, fmt);
      }
      case 'd': {
        const dt = applyDateOffset(now, attrs.offset, 'day');
        const fmt = attrs.format && /^[djlD]$/.test(attrs.format) ? attrs.format : 'd';
        return formatPhpDate(dt, fmt);
      }
      case 'dmy': {
        const dt = applyDateOffset(now, attrs.offset, 'day');
        const fmt = attrs.format || 'd/m/Y';
        return formatPhpDate(dt, fmt);
      }
      case 'c':
        return '©';
      case 'cc':
        return 'Copyright';
      case 'cy': {
        const dt = applyDateOffset(now, attrs.offset, 'year');
        return `© ${dt.getFullYear()}`;
      }
      case 'cyy': {
        const currentYear = now.getFullYear();
        const startYear = Number.parseInt(attrs.year ?? attrs.from ?? '', 10);
        if (!Number.isNaN(startYear) && startYear > 1900 && startYear < currentYear) {
          return `© ${startYear}–${currentYear}`;
        }
        return `© ${currentYear}`;
      }
      case 't':
      case 'r':
        return '®';
      case 'tm':
        return '™';
      case 'sm':
        return '℠';
      case 'site_title':
        return siteTitle;
      case 'show_user_ip':
        return visitorIp;
      default:
        return fullMatch;
    }
  });
}


