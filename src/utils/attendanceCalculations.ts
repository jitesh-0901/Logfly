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
