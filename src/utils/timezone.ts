import { formatInTimeZone } from 'date-fns-tz';

export const COMPANY_TIMEZONE = 'Asia/Kolkata';

export function formatISTDate(isoOrDate: string | Date | null | undefined, pattern = 'dd MMM yyyy'): string {
  if (!isoOrDate) return '—';
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '—';
  return formatInTimeZone(date, COMPANY_TIMEZONE, pattern);
}

export function formatISTTime(isoOrDate: string | Date | null | undefined, pattern = 'hh:mm a'): string {
  if (!isoOrDate) return '—';
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '—';
  return formatInTimeZone(date, COMPANY_TIMEZONE, pattern);
}

export function formatISTDateTime(isoOrDate: string | Date | null | undefined): string {
  if (!isoOrDate) return '—';
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '—';
  return formatInTimeZone(date, COMPANY_TIMEZONE, 'dd MMM yyyy, hh:mm a');
}

export function getISTTodayDateString(): string {
  return formatInTimeZone(new Date(), COMPANY_TIMEZONE, 'yyyy-MM-dd');
}

export function getISTMonthStartDateString(): string {
  return formatInTimeZone(new Date(), COMPANY_TIMEZONE, 'yyyy-MM-01');
}

export function getISTCurrentYearMonth(): string {
  return formatInTimeZone(new Date(), COMPANY_TIMEZONE, 'yyyy-MM');
}

export function toISTDatetimeLocalValue(isoOrDate: string | Date | null | undefined): string {
  if (!isoOrDate) return '';
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '';
  return formatInTimeZone(date, COMPANY_TIMEZONE, "yyyy-MM-dd'T'HH:mm");
}

export function istDatetimeLocalToUTCISO(localValue: string): string {
  // Input format: yyyy-MM-ddTHH:mm in Asia/Kolkata (+05:30)
  return new Date(`${localValue}:00+05:30`).toISOString();
}
