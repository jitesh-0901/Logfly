import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAttendanceMetrics,
  computeAttendancePeriodSummary,
  computeMonthlyPayrollSummary,
} from '../src/utils/attendanceCalculations.ts';

test('Scenario 1: Standard 9-hour IST shift with 30m lunch + 15m short break (on-time)', () => {
  // 09:30 AM IST -> 04:00 AM UTC; 06:30 PM IST -> 13:00 PM UTC
  const result = calculateAttendanceMetrics({
    checkInIso: '2026-12-28T04:00:00.000Z',
    checkOutIso: '2026-12-28T13:00:00.000Z',
    breakDurationsSeconds: [1800, 900],
    workStartTimeHHMM: '09:30',
    lateThresholdMinutes: 15,
    halfDayThresholdMinutes: 240,
  });

  assert.equal(result.grossSeconds, 9 * 3600); // 32400s
  assert.equal(result.breakSeconds, 2700); // 45m
  assert.equal(result.netSeconds, 9 * 3600 - 2700); // 8h 15m = 29700s
  assert.equal(result.isLate, false);
  assert.equal(result.isHalfDay, false);
});

test('Scenario 2: Late arrival (09:46 AM IST > 09:30 + 15m grace)', () => {
  // 09:46 AM IST -> 04:16 AM UTC
  const result = calculateAttendanceMetrics({
    checkInIso: '2026-12-28T04:16:00.000Z',
    checkOutIso: '2026-12-28T13:00:00.000Z',
    breakDurationsSeconds: [0],
    workStartTimeHHMM: '09:30',
    lateThresholdMinutes: 15,
  });

  assert.equal(result.isLate, true);
  assert.equal(result.isHalfDay, false);
});

test('Scenario 3: Exact grace boundary (09:45 AM IST) is NOT marked late', () => {
  // 09:45 AM IST -> 04:15 AM UTC
  const result = calculateAttendanceMetrics({
    checkInIso: '2026-12-28T04:15:00.000Z',
    checkOutIso: '2026-12-28T13:00:00.000Z',
    breakDurationsSeconds: [],
    workStartTimeHHMM: '09:30',
    lateThresholdMinutes: 15,
  });

  assert.equal(result.isLate, false);
});

test('Scenario 4: Half-day detection when net working time < 4 hours (240 minutes)', () => {
  // 09:30 AM IST to 01:45 PM IST (4h15m gross) minus 30m break = 3h45m net (< 4h)
  const result = calculateAttendanceMetrics({
    checkInIso: '2026-12-28T04:00:00.000Z',
    checkOutIso: '2026-12-28T08:15:00.000Z',
    breakDurationsSeconds: [1800],
    halfDayThresholdMinutes: 240,
  });

  assert.equal(result.grossSeconds, 15300);
  assert.equal(result.breakSeconds, 1800);
  assert.equal(result.netSeconds, 13500); // 3h 45m
  assert.equal(result.isHalfDay, true);
});

test('Scenario 5: Invalid check-out earlier than check-in throws error', () => {
  assert.throws(() => {
    calculateAttendanceMetrics({
      checkInIso: '2026-12-28T10:00:00.000Z',
      checkOutIso: '2026-12-28T09:00:00.000Z',
      breakDurationsSeconds: [],
    });
  }, /Check-out time cannot be earlier than check-in time/);
});

test('Scenario 6: Period contribution summary (1 Day, 1 Week, 1 Month, 1 Year)', () => {
  const summary = computeAttendancePeriodSummary(
    [
      { work_date: '2026-12-28', net_seconds: 3600, break_seconds: 300 },   // Today (1D, 1W, 1M, 1Y)
      { work_date: '2026-12-24', net_seconds: 7200, break_seconds: 600 },   // 4 days ago (1W, 1M, 1Y)
      { work_date: '2026-12-10', net_seconds: 10800, break_seconds: 900 },  // 18 days ago (1M, 1Y)
      { work_date: '2026-06-01', net_seconds: 14400, break_seconds: 1200 }, // 210 days ago (1Y)
    ],
    '2026-12-28'
  );

  assert.equal(summary.day1.netSeconds, 3600);
  assert.equal(summary.day1.sessions, 1);
  assert.equal(summary.week1.netSeconds, 10800);
  assert.equal(summary.week1.sessions, 2);
  assert.equal(summary.month1.netSeconds, 21600);
  assert.equal(summary.month1.sessions, 3);
  assert.equal(summary.year1.netSeconds, 36000);
  assert.equal(summary.year1.sessions, 4);
});

test('Scenario 7: Monthly payroll summary aggregates multiple daily check-ins accurately', () => {
  const payroll = computeMonthlyPayrollSummary(
    [
      { id: 'u1', full_name: 'Aarav', email: 'a@logfly.com', department: 'Engineering', is_active: true },
      { id: 'u2', full_name: 'Priya', email: 'p@logfly.com', department: 'Design', is_active: true },
    ],
    [
      // u1 checked in twice on 2027-01-01 (3h + 5h = 8h total -> 1 present day, NOT half-day)
      { user_id: 'u1', work_date: '2027-01-01', net_seconds: 10800, break_seconds: 0, is_late: true },
      { user_id: 'u1', work_date: '2027-01-01', net_seconds: 18000, break_seconds: 900, is_late: false },
      // u1 worked 3h on 2027-01-02 -> half-day
      { user_id: 'u1', work_date: '2027-01-02', net_seconds: 10800, break_seconds: 0, is_late: false },
      // Different month ignored
      { user_id: 'u1', work_date: '2026-12-28', net_seconds: 28800, break_seconds: 0, is_late: false },
    ],
    '2027-01',
    240
  );

  assert.equal(payroll.length, 2);
  assert.equal(payroll[0].presentDays, 2);
  assert.equal(payroll[0].sessionsCount, 3);
  assert.equal(payroll[0].lateDays, 1);
  assert.equal(payroll[0].halfDays, 1);
  assert.equal(payroll[0].totalNetSeconds, 39600); // 11h
  assert.equal(payroll[0].totalBreakSeconds, 900);
  assert.equal(payroll[0].avgHoursPerDay, 5.5);
  assert.equal(payroll[1].presentDays, 0);
});
