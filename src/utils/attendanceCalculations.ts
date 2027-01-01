export interface AttendanceCalculationInput {
  checkInIso: string;
  checkOutIso: string;
  breakDurationsSeconds: number[];
  workStartTimeHHMM?: string; // e.g. '09:30'
  lateThresholdMinutes?: number; // e.g. 15
  halfDayThresholdMinutes?: number; // e.g. 240
}

export interface AttendanceCalculationResult {
  grossSeconds: number;
  breakSeconds: number;
  netSeconds: number;
  isLate: boolean;
  isHalfDay: boolean;
}

/**
 * Mirrors PostgreSQL `check_in` / `check_out` calculation logic in `003_functions.sql`.
 * All date/time comparisons for late arrival use Asia/Kolkata (+05:30).
 */
export function calculateAttendanceMetrics(input: AttendanceCalculationInput): AttendanceCalculationResult {
  const checkInMs = new Date(input.checkInIso).getTime();
  const checkOutMs = new Date(input.checkOutIso).getTime();

  if (Number.isNaN(checkInMs) || Number.isNaN(checkOutMs)) {
    throw new Error('Invalid check-in or check-out timestamp');
  }
  if (checkOutMs < checkInMs) {
    throw new Error('Check-out time cannot be earlier than check-in time');
  }

  const grossSeconds = Math.max(0, Math.floor((checkOutMs - checkInMs) / 1000));
  const breakSeconds = input.breakDurationsSeconds.reduce((sum, sec) => sum + Math.max(0, Math.floor(sec)), 0);
  const netSeconds = Math.max(0, grossSeconds - breakSeconds);

  // Convert checkInMs to Asia/Kolkata (+05:30 = 330 minutes)
  const istOffsetMs = 330 * 60 * 1000;
  const istDate = new Date(checkInMs + istOffsetMs);
  const istMinutesOfDay = istDate.getUTCHours() * 60 + istDate.getUTCMinutes();

  const [startH, startM] = (input.workStartTimeHHMM ?? '09:30').split(':').map(Number);
  const lateCutoffMinutes = startH * 60 + startM + (input.lateThresholdMinutes ?? 15);
  const isLate = istMinutesOfDay > lateCutoffMinutes;

  const halfDaySeconds = (input.halfDayThresholdMinutes ?? 240) * 60;
  const isHalfDay = netSeconds < halfDaySeconds;

  return {
    grossSeconds,
    breakSeconds,
    netSeconds,
    isLate,
    isHalfDay,
  };
}

export interface PeriodContribution {
  netSeconds: number;
  breakSeconds: number;
  sessions: number;
}

export interface AttendancePeriodSummary {
  day1: PeriodContribution;
  week1: PeriodContribution;
  month1: PeriodContribution;
  year1: PeriodContribution;
}

export function computeAttendancePeriodSummary(
  records: Array<{ work_date: string; net_seconds: number; break_seconds: number }>,
  todayIST: string
): AttendancePeriodSummary {
  const todayMs = new Date(`${todayIST}T00:00:00+05:30`).getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  const init = (): PeriodContribution => ({ netSeconds: 0, breakSeconds: 0, sessions: 0 });
  const result: AttendancePeriodSummary = {
    day1: init(),
    week1: init(),
    month1: init(),
    year1: init(),
  };

  for (const r of records) {
    const recMs = new Date(`${r.work_date}T00:00:00+05:30`).getTime();
    if (Number.isNaN(recMs)) continue;
    const diffDays = Math.floor((todayMs - recMs) / dayMs);
    if (diffDays < 0) continue;

    const add = (bucket: PeriodContribution) => {
      bucket.netSeconds += r.net_seconds || 0;
      bucket.breakSeconds += r.break_seconds || 0;
      bucket.sessions += 1;
    };

    if (diffDays === 0) add(result.day1);
    if (diffDays < 7) add(result.week1);
    if (diffDays < 30) add(result.month1);
    if (diffDays < 365) add(result.year1);
  }

  return result;
}

export interface EmployeePayrollSummaryRow {
  userId: string;
  fullName: string;
  email: string;
  department: string;
  presentDays: number;
  sessionsCount: number;
  lateDays: number;
  halfDays: number;
  totalBreakSeconds: number;
  totalNetSeconds: number;
  avgHoursPerDay: number;
}

export function computeMonthlyPayrollSummary(
  employees: Array<{ id: string; full_name: string; email: string; department: string; is_active: boolean }>,
  records: Array<{ user_id: string; work_date: string; net_seconds: number; break_seconds: number; is_late: boolean }>,
  yearMonth: string, // YYYY-MM
  halfDayThresholdMinutes = 240
): EmployeePayrollSummaryRow[] {
  const halfDayThresholdSec = halfDayThresholdMinutes * 60;
  const monthRecords = records.filter((r) => r.work_date.startsWith(yearMonth));

  return employees
    .filter((e) => e.is_active)
    .map((emp) => {
      const empRecs = monthRecords.filter((r) => r.user_id === emp.id);
      const dayMap = new Map<string, { netSec: number; breakSec: number; isLate: boolean }>();

      for (const r of empRecs) {
        const cur = dayMap.get(r.work_date) ?? { netSec: 0, breakSec: 0, isLate: false };
        cur.netSec += r.net_seconds || 0;
        cur.breakSec += r.break_seconds || 0;
        if (r.is_late) cur.isLate = true;
        dayMap.set(r.work_date, cur);
      }

      let lateDays = 0;
      let halfDays = 0;
      let totalNetSeconds = 0;
      let totalBreakSeconds = 0;

      for (const day of dayMap.values()) {
        totalNetSeconds += day.netSec;
        totalBreakSeconds += day.breakSec;
        if (day.isLate) lateDays += 1;
        if (day.netSec > 0 && day.netSec < halfDayThresholdSec) halfDays += 1;
      }

      const presentDays = dayMap.size;
      const avgHoursPerDay = presentDays > 0 ? Number((totalNetSeconds / presentDays / 3600).toFixed(2)) : 0;

      return {
        userId: emp.id,
        fullName: emp.full_name,
        email: emp.email,
        department: emp.department,
        presentDays,
        sessionsCount: empRecs.length,
        lateDays,
        halfDays,
        totalBreakSeconds,
        totalNetSeconds,
        avgHoursPerDay,
      };
    });
}
