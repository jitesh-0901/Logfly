import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAttendanceMetrics } from '../src/utils/attendanceCalculations.ts';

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
