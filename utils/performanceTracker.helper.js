const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');

dayjs.extend(utc);
dayjs.extend(timezone);

const TZ = 'Asia/Kolkata';
const NEAR_TARGET_THRESHOLD = 90;

function nowInTz() {
  return dayjs().tz(TZ);
}

function nowInTzForDb() {
  return nowInTz().format('YYYY-MM-DD HH:mm:ss');
}

function todayInTz() {
  return nowInTz().format('YYYY-MM-DD');
}

/** Add (or subtract) days from a YYYY-MM-DD date in app timezone. */
function addDaysYmd(days, fromDate = todayInTz()) {
  return dayjs.tz(fromDate, TZ).add(days, 'day').format('YYYY-MM-DD');
}

/**
 * Normalize any date-like input to YYYY-MM-DD in Asia/Kolkata.
 * Plain YYYY-MM-DD strings are kept as-is (calendar date, no TZ shift).
 * ISO datetimes / Date objects are converted via IST so pickers that send
 * midnight IST as previous-day UTC do not lose a day.
 */
function safeFormatDate(value) {
  if (value === null || value === undefined || value === '') return null;

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  }

  const parsed = dayjs(value);
  if (!parsed.isValid()) return null;
  return parsed.tz(TZ).format('YYYY-MM-DD');
}

/**
 * Resolve the applicable target for a given date.
 */
function findApplicableTarget(targets, date, periodType = 'daily') {
  const d = safeFormatDate(date);
  if (!d) return undefined;

  return targets.find((t) => {
    if (t.period_type !== periodType) return false;
    const from = safeFormatDate(t.effective_from);
    if (!from) return false;
    const to = safeFormatDate(t.effective_to);
    if (d < from) return false;
    if (to && d > to) return false;
    return true;
  });
}

/**
 * Evaluate actual vs target and return status metadata.
 */
function evaluatePerformance(actual, target, higherIsBetter = true) {
  const actualNum = parseFloat(actual) || 0;
  const targetNum = parseFloat(target) || 0;
  const difference = parseFloat((actualNum - targetNum).toFixed(2));
  const achievementPct = targetNum > 0
    ? parseFloat(((actualNum / targetNum) * 100).toFixed(2))
    : (actualNum > 0 ? 100 : 0);

  let status = 'NO_TARGET';
  if (targetNum > 0) {
    if (higherIsBetter) {
      if (actualNum >= targetNum) status = actualNum > targetNum ? 'ABOVE_TARGET' : 'TARGET_ACHIEVED';
      else if (achievementPct >= NEAR_TARGET_THRESHOLD) status = 'NEAR_TARGET';
      else status = 'TARGET_MISSED';
    } else {
      if (actualNum <= targetNum) status = actualNum < targetNum ? 'ABOVE_TARGET' : 'TARGET_ACHIEVED';
      else if (achievementPct <= 110) status = 'NEAR_TARGET';
      else status = 'TARGET_MISSED';
    }
  }

  return {
    actualValue: actualNum,
    targetValue: targetNum,
    difference,
    achievementPct,
    status,
    isAchieved: status === 'TARGET_ACHIEVED' || status === 'ABOVE_TARGET',
    isMissed: status === 'TARGET_MISSED',
    isNearTarget: status === 'NEAR_TARGET',
  };
}

function getMonthRange(year, month) {
  const start = dayjs.tz(`${year}-${String(month).padStart(2, '0')}-01`, TZ).startOf('month');
  const end = start.endOf('month');
  return { start: start.format('YYYY-MM-DD'), end: end.format('YYYY-MM-DD'), daysInMonth: end.date() };
}

function getWeekRange(date) {
  const d = dayjs.tz(date, TZ);
  if (!d.isValid()) {
    return { start: null, end: null };
  }
  return {
    start: d.startOf('week').format('YYYY-MM-DD'),
    end: d.endOf('week').format('YYYY-MM-DD'),
  };
}

function deriveMonthlyTarget(dailyTarget, daysInMonth) {
  return parseFloat((parseFloat(dailyTarget) * daysInMonth).toFixed(2));
}

module.exports = {
  TZ,
  NEAR_TARGET_THRESHOLD,
  nowInTz,
  nowInTzForDb,
  todayInTz,
  addDaysYmd,
  safeFormatDate,
  findApplicableTarget,
  evaluatePerformance,
  getMonthRange,
  getWeekRange,
  deriveMonthlyTarget,
  dayjs,
};
