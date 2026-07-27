const {
  daily_entries: DailyEntry,
  metrics: Metric,
  branches: Branch,
  metric_branches: MetricBranch,
  metric_categories: MetricCategory,
} = require('../../models');
const { Op } = require('sequelize');
const dailyEntryService = require('./dailyEntryService');
const targetService = require('./targetService');
const {
  evaluatePerformance,
  dayjs,
  TZ,
  todayInTz,
  nowInTz,
  getWeekRange,
  safeFormatDate,
} = require('../../utils/performanceTracker.helper');

function resolveDateRange(filters = {}) {
  const today = todayInTz();
  const { date, month, year, startDate, endDate } = filters;

  if (startDate && endDate) {
    const startParsed = dayjs.tz(startDate, 'YYYY-MM-DD', TZ);
    const endParsed = dayjs.tz(endDate, 'YYYY-MM-DD', TZ);
    if (!startParsed.isValid() || !endParsed.isValid()) {
      const err = new Error('Invalid date range filter');
      err.statusCode = 400;
      throw err;
    }
    let start = startParsed.format('YYYY-MM-DD');
    let end = endParsed.format('YYYY-MM-DD');
    if (start > end) {
      const swap = start;
      start = end;
      end = swap;
    }
    const cappedEnd = end > today ? today : end;
    const cappedStart = start > cappedEnd ? cappedEnd : start;
    return {
      startDate: cappedStart,
      endDate: cappedEnd,
      referenceDate: cappedEnd,
    };
  }

  if (date) {
    const parsed = dayjs.tz(date, 'YYYY-MM-DD', TZ);
    if (!parsed.isValid()) {
      const err = new Error('Invalid date filter');
      err.statusCode = 400;
      throw err;
    }
    const normalized = parsed.format('YYYY-MM-DD');
    return { startDate: normalized, endDate: normalized, referenceDate: normalized };
  }

  if (month) {
    const monthStart = dayjs.tz(month, 'YYYY-MM', TZ);
    if (!monthStart.isValid()) {
      const err = new Error('Invalid month filter');
      err.statusCode = 400;
      throw err;
    }
    const start = monthStart.startOf('month').format('YYYY-MM-DD');
    const end = monthStart.endOf('month').format('YYYY-MM-DD');
    const cappedEnd = end > today ? today : end;
    return { startDate: start, endDate: cappedEnd, referenceDate: cappedEnd };
  }

  if (year) {
    const yearNum = Number(year);
    if (!Number.isInteger(yearNum) || yearNum < 1900 || yearNum > 9999) {
      const err = new Error('Invalid year filter');
      err.statusCode = 400;
      throw err;
    }
    const start = `${yearNum}-01-01`;
    const end = `${yearNum}-12-31`;
    const cappedEnd = end > today ? today : end;
    return { startDate: start, endDate: cappedEnd, referenceDate: cappedEnd };
  }

  return { startDate: today, endDate: today, referenceDate: today };
}

function normalizeEntryDate(value) {
  return safeFormatDate(value);
}

function getWeekKey(dateStr) {
  const range = getWeekRange(dateStr);
  return range.start;
}

function formatTrendLabel(key, period) {
  if (!key) return '—';

  if (period === 'monthly') {
    const parsed = dayjs.tz(`${key}-01`, 'YYYY-MM-DD', TZ);
    return parsed.isValid() ? parsed.format('MMM YYYY') : String(key);
  }

  if (period === 'weekly') {
    return `Wk ${String(key).slice(5)}`;
  }

  const parsed = dayjs.tz(key, 'YYYY-MM-DD', TZ);
  return parsed.isValid() ? parsed.format('DD MMM') : String(key);
}

function buildTrendSeries(entries, period = 'daily') {
  const buckets = new Map();

  for (const entry of entries) {
    const entryDate = normalizeEntryDate(entry.entry_date);
    if (!entryDate) continue;

    let key = entryDate;
    if (period === 'weekly') {
      key = getWeekKey(entryDate);
      if (!key) continue;
    }
    if (period === 'monthly') {
      key = dayjs(entryDate).format('YYYY-MM');
    }

    const bucket = buckets.get(key) || {
      actualSum: 0,
      targetSum: 0,
      targetCount: 0,
      achieved: 0,
      missed: 0,
      near: 0,
    };

    bucket.actualSum += parseFloat(entry.actual_value);

    const evalResult = evaluatePerformance(
      entry.actual_value,
      entry.target_value ?? null,
      entry.higher_is_better ?? true
    );

    if (entry.target_value !== null && entry.target_value !== undefined) {
      bucket.targetSum += entry.target_value;
      bucket.targetCount += 1;
    }

    if (evalResult?.isAchieved) bucket.achieved += 1;
    else if (evalResult?.isMissed) bucket.missed += 1;
    else if (evalResult?.isNearTarget) bucket.near += 1;

    buckets.set(key, bucket);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, bucket]) => {
      const target =
        bucket.targetCount > 0
          ? parseFloat((bucket.targetSum / bucket.targetCount).toFixed(2))
          : null;
      const achievementPct =
        target && target > 0
          ? parseFloat(((bucket.actualSum / target) * 100).toFixed(2))
          : 0;

      let label = formatTrendLabel(key, period);

      return {
        key,
        label,
        actual: parseFloat(bucket.actualSum.toFixed(2)),
        target,
        achievementPct,
        achieved: bucket.achieved,
        missed: bucket.missed,
        near: bucket.near,
      };
    });
}

function matchesMetricFilters(metric, { categoryId, metricId }) {
  if (categoryId && metric.category?.id !== Number(categoryId)) return false;
  if (metricId && metric.id !== Number(metricId)) return false;
  return true;
}

async function buildMetricRows(formItems, filters = {}, branch = null) {
  const filteredItems = formItems.filter((item) => matchesMetricFilters(item.metric, filters));

  let achieved = 0;
  let missed = 0;
  let nearTarget = 0;
  let evaluated = 0;

  const metricRows = filteredItems.map((item) => {
    const actual = item.entry?.actual_value ?? null;
    const evalResult =
      actual !== null
        ? evaluatePerformance(actual, item.targetValue, item.metric.higher_is_better ?? true)
        : null;

    if (evalResult && item.targetValue !== null) {
      evaluated += 1;
      if (evalResult.isAchieved) achieved += 1;
      else if (evalResult.isMissed) missed += 1;
      else if (evalResult.isNearTarget) nearTarget += 1;
    }

    return {
      branchId: branch?.id ?? null,
      branchName: branch?.name ?? null,
      metricId: item.metric.id,
      metricName: item.metric.name,
      categoryName: item.metric.category?.name || 'Uncategorized',
      actualValue: actual !== null ? parseFloat(actual) : null,
      targetValue: item.targetValue,
      achievementPct: evalResult?.achievementPct ?? 0,
      status: evalResult?.status ?? 'NO_TARGET',
      isAchieved: evalResult?.isAchieved ?? false,
      isMissed: evalResult?.isMissed ?? false,
      isNearTarget: evalResult?.isNearTarget ?? false,
    };
  });

  const totalWithData = metricRows.filter((row) => row.actualValue !== null).length;
  const overallAchievementPct =
    evaluated > 0 ? parseFloat(((achieved / evaluated) * 100).toFixed(2)) : 0;

  return {
    kpiSummary: {
      totalMetrics: totalWithData || metricRows.length,
      achieved,
      missed,
      nearTarget,
      overallAchievementPct,
    },
    metricRows,
    metricMeta: filteredItems.reduce((acc, item) => {
      const key = branch ? `${branch.id}_${item.metric.id}` : String(item.metric.id);
      acc[key] = {
        branchId: branch?.id ?? null,
        metricId: item.metric.id,
        target: item.targetValue,
        higherIsBetter: item.metric.higher_is_better ?? true,
        categoryId: item.metric.category?.id ?? null,
      };
      return acc;
    }, {}),
  };
}

function mergeKpiSummaries(summaries) {
  const merged = summaries.reduce(
    (acc, summary) => ({
      totalMetrics: acc.totalMetrics + summary.totalMetrics,
      achieved: acc.achieved + summary.achieved,
      missed: acc.missed + summary.missed,
      nearTarget: acc.nearTarget + summary.nearTarget,
    }),
    { totalMetrics: 0, achieved: 0, missed: 0, nearTarget: 0 }
  );

  const evaluated = merged.achieved + merged.missed + merged.nearTarget;
  merged.overallAchievementPct =
    evaluated > 0 ? parseFloat(((merged.achieved / evaluated) * 100).toFixed(2)) : 0;

  return merged;
}

async function resolveDashboardBranches(filters = {}) {
  const branchWhere = { isDeleted: 0, status: 1 };
  if (filters.regionId) branchWhere.region_id = Number(filters.regionId);

  if (filters.branchId) {
    const branch = await Branch.findOne({
      where: { id: Number(filters.branchId), ...branchWhere },
      attributes: ['id', 'name'],
    });
    return branch ? [branch] : [];
  }

  return Branch.findAll({
    where: branchWhere,
    attributes: ['id', 'name'],
    order: [['name', 'ASC']],
  });
}

/**
 * Aggregate KPI / metric rows using the target effective on each entry date
 * (so previous target versions are applied for historical days).
 */
function buildMetricRowsFromEntries(entries, targets, branches, filters = {}) {
  const branchMap = Object.fromEntries(branches.map((b) => [b.id, b]));
  const aggregates = new Map();

  for (const entry of entries) {
    const metric = entry.metric;
    if (!metric) continue;
    if (!matchesMetricFilters(metric, filters)) continue;

    const entryDate = normalizeEntryDate(entry.entry_date);
    if (!entryDate) continue;

    const targetValue = targetService.resolveDailyTargetValue(
      targets,
      entry.metric_id,
      entry.branch_id,
      entryDate
    );

    const key = `${entry.branch_id}_${entry.metric_id}`;
    const row = aggregates.get(key) || {
      branchId: entry.branch_id,
      branchName: branchMap[entry.branch_id]?.name ?? null,
      metricId: metric.id,
      metricName: metric.name,
      categoryName: metric.category?.name || 'Uncategorized',
      categoryId: metric.category?.id ?? null,
      higherIsBetter: metric.higher_is_better ?? true,
      actualSum: 0,
      targetSum: 0,
      targetCount: 0,
      entryCount: 0,
    };

    row.actualSum += parseFloat(entry.actual_value) || 0;
    row.entryCount += 1;
    if (targetValue !== null && targetValue !== undefined) {
      row.targetSum += targetValue;
      row.targetCount += 1;
    }
    aggregates.set(key, row);
  }

  let achieved = 0;
  let missed = 0;
  let nearTarget = 0;
  let evaluated = 0;

  const metricRows = Array.from(aggregates.values()).map((row) => {
    const actualValue = row.entryCount
      ? parseFloat(row.actualSum.toFixed(2))
      : null;
    const targetValue = row.targetCount
      ? parseFloat(row.targetSum.toFixed(2))
      : null;
    const evalResult =
      actualValue !== null
        ? evaluatePerformance(actualValue, targetValue, row.higherIsBetter)
        : null;

    if (evalResult && targetValue !== null) {
      evaluated += 1;
      if (evalResult.isAchieved) achieved += 1;
      else if (evalResult.isMissed) missed += 1;
      else if (evalResult.isNearTarget) nearTarget += 1;
    }

    return {
      branchId: row.branchId,
      branchName: row.branchName,
      metricId: row.metricId,
      metricName: row.metricName,
      categoryName: row.categoryName,
      actualValue,
      targetValue,
      achievementPct: evalResult?.achievementPct ?? 0,
      status: evalResult?.status ?? 'NO_TARGET',
      isAchieved: evalResult?.isAchieved ?? false,
      isMissed: evalResult?.isMissed ?? false,
      isNearTarget: evalResult?.isNearTarget ?? false,
    };
  });

  const totalWithData = metricRows.filter((row) => row.actualValue !== null).length;

  return {
    kpiSummary: {
      totalMetrics: totalWithData || metricRows.length,
      achieved,
      missed,
      nearTarget,
      overallAchievementPct:
        evaluated > 0 ? parseFloat(((achieved / evaluated) * 100).toFixed(2)) : 0,
    },
    metricRows,
  };
}

exports.getDashboard = async (filters = {}) => {
  const branchId = filters.branchId ? Number(filters.branchId) : null;
  const period = filters.period || 'daily';
  const dateRange = resolveDateRange(filters);
  const categoryId = filters.categoryId ? Number(filters.categoryId) : null;
  const metricId = filters.metricId ? Number(filters.metricId) : null;
  const regionId = filters.regionId ? Number(filters.regionId) : null;

  const branches = await resolveDashboardBranches(filters);
  if (!branches.length) {
    const err = new Error('No active branches found for the given filters');
    err.statusCode = 404;
    throw err;
  }

  const branchIds = branches.map((branch) => branch.id);
  const metricFilter = { categoryId, metricId };

  const entryWhere = {
    branch_id: { [Op.in]: branchIds },
    isDeleted: 0,
    entry_date: { [Op.between]: [dateRange.startDate, dateRange.endDate] },
  };
  if (metricId) entryWhere.metric_id = metricId;

  const entries = await DailyEntry.findAll({
    where: entryWhere,
    include: [{
      model: Metric,
      as: 'metric',
      include: [{ model: MetricCategory, as: 'category' }],
    }],
    order: [['entry_date', 'ASC']],
  });

  // All overlapping target versions in the range (current + previous)
  const targets = await targetService.loadDailyTargetsForRange({
    branchIds,
    metricIds: metricId ? [metricId] : null,
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  });

  const isSingleDay = dateRange.startDate === dateRange.endDate;
  let kpiSummary;
  let metricRows;

  if (isSingleDay) {
    // Keep form-shaped rows for a single day (includes metrics with no entry yet)
    kpiSummary = {
      totalMetrics: 0,
      achieved: 0,
      missed: 0,
      nearTarget: 0,
      overallAchievementPct: 0,
    };
    metricRows = [];
    for (const branch of branches) {
      const formData = await dailyEntryService.getEntryForm(branch.id, dateRange.referenceDate);
      // Ensure form targets come from date-effective resolution (including previous versions)
      formData.items = formData.items.map((item) => ({
        ...item,
        targetValue: targetService.resolveDailyTargetValue(
          targets,
          item.metric.id,
          branch.id,
          dateRange.referenceDate
        ),
      }));
      const branchData = await buildMetricRows(formData.items, metricFilter, branch);
      kpiSummary = mergeKpiSummaries([kpiSummary, branchData.kpiSummary]);
      metricRows.push(...branchData.metricRows);
    }
  } else {
    ({ kpiSummary, metricRows } = buildMetricRowsFromEntries(
      entries,
      targets,
      branches,
      metricFilter
    ));
  }

  const trendEntries = [];
  for (const entry of entries) {
    if (!matchesMetricFilters(entry.metric, metricFilter)) continue;

    const entryDate = normalizeEntryDate(entry.entry_date);
    if (!entryDate) continue;

    const targetValue = targetService.resolveDailyTargetValue(
      targets,
      entry.metric_id,
      entry.branch_id,
      entryDate
    );

    trendEntries.push({
      entry_date: entryDate,
      actual_value: parseFloat(entry.actual_value),
      metric_id: entry.metric_id,
      target_value: targetValue,
      higher_is_better: entry.metric.higher_is_better ?? true,
    });
  }

  const trendsByMetric = {};
  const trendEntriesByMetric = {};
  for (const entry of trendEntries) {
    const metricKey = entry.metric_id;
    if (!trendEntriesByMetric[metricKey]) trendEntriesByMetric[metricKey] = [];
    trendEntriesByMetric[metricKey].push(entry);
  }
  for (const [metricKey, metricTrendEntries] of Object.entries(trendEntriesByMetric)) {
    trendsByMetric[metricKey] = buildTrendSeries(metricTrendEntries, period);
  }

  const branchWhere = { isDeleted: 0, status: 1 };
  if (regionId) branchWhere.region_id = regionId;

  return {
    filters: {
      branchId,
      branchIds,
      categoryId,
      metricId,
      regionId,
      period,
      date: filters.date || null,
      month: filters.month || null,
      year: filters.year || null,
      startDate: dateRange.startDate,
      endDate: dateRange.endDate,
      referenceDate: dateRange.referenceDate,
      scope: branchId ? 'branch' : 'all',
    },
    kpiSummary,
    targetIndicators: {
      achieved: kpiSummary.achieved,
      nearTarget: kpiSummary.nearTarget,
      missed: kpiSummary.missed,
    },
    metricRows,
    trends: buildTrendSeries(trendEntries, period),
    trendsByMetric,
    meta: {
      activeBranches: await Branch.count({ where: branchWhere }),
      activeMetrics: await Metric.count({ where: { isDeleted: 0, status: 1 } }),
      branchesIncluded: branches.length,
    },
  };
};

exports.getTrendData = async (filters = {}) => {
  const { metricId, branchId, regionId, period = 'daily', categoryId } = filters;

  let startDate;
  let endDate;

  if (filters.startDate && filters.endDate) {
    startDate = filters.startDate;
    endDate = filters.endDate;
  } else if (period === 'monthly') {
    const y = Number(filters.year) || nowInTz().year();
    startDate = `${y}-01-01`;
    endDate = `${y}-12-31`;
  } else if (period === 'weekly') {
    const ref = filters.date || todayInTz();
    const range = getWeekRange(ref);
    startDate = dayjs(range.start).subtract(8, 'week').format('YYYY-MM-DD');
    endDate = range.end;
  } else {
    const ref = filters.date || todayInTz();
    startDate = dayjs.tz(ref, TZ).subtract(30, 'day').format('YYYY-MM-DD');
    endDate = ref;
  }

  const entryWhere = { entry_date: { [Op.between]: [startDate, endDate] }, isDeleted: 0 };
  if (metricId) entryWhere.metric_id = metricId;
  if (branchId) entryWhere.branch_id = branchId;

  const branchWhere = { isDeleted: 0, status: 1 };
  if (regionId) branchWhere.region_id = regionId;

  const entries = await DailyEntry.findAll({
    where: entryWhere,
    include: [
      { model: Metric, as: 'metric', required: true, include: [{ model: MetricCategory, as: 'category' }] },
      { model: Branch, as: 'branch', where: branchWhere, required: true },
    ],
    order: [['entry_date', 'ASC']],
  });

  const branchIds = [...new Set(entries.map((e) => e.branch_id))];
  const metricIds = metricId
    ? [Number(metricId)]
    : [...new Set(entries.map((e) => e.metric_id))];

  const targets = await targetService.loadDailyTargetsForRange({
    branchIds,
    metricIds,
    startDate,
    endDate,
  });

  const trendEntries = [];
  for (const entry of entries) {
    if (categoryId && entry.metric.category?.id !== Number(categoryId)) continue;

    const entryDate = normalizeEntryDate(entry.entry_date);
    if (!entryDate) continue;

    const targetValue = targetService.resolveDailyTargetValue(
      targets,
      entry.metric_id,
      entry.branch_id,
      entryDate
    );

    trendEntries.push({
      entry_date: entryDate,
      actual_value: parseFloat(entry.actual_value),
      metric_id: entry.metric_id,
      target_value: targetValue,
      higher_is_better: entry.metric.higher_is_better,
    });
  }

  return buildTrendSeries(trendEntries, period);
};

exports.getMissingEntries = async (filters = {}) => {
  const entryDate = filters.date || todayInTz();
  const branchWhere = { isDeleted: 0, status: 1 };
  if (filters.regionId) branchWhere.region_id = filters.regionId;

  const branches = filters.branchId
    ? [await Branch.findOne({ where: { id: filters.branchId, ...branchWhere } })].filter(Boolean)
    : await Branch.findAll({ where: branchWhere });

  const missing = [];
  for (const branch of branches) {
    const mappings = await MetricBranch.findAll({
      where: { branch_id: branch.id },
      include: [{ model: Metric, as: 'metric', where: { isDeleted: 0, status: 1 } }],
    });

    for (const mapping of mappings) {
      const entry = await DailyEntry.findOne({
        where: {
          entry_date: entryDate,
          branch_id: branch.id,
          metric_id: mapping.metric_id,
          isDeleted: 0,
        },
      });
      if (!entry) {
        missing.push({ date: entryDate, branch, metric: mapping.metric });
      }
    }
  }

  return { date: entryDate, count: missing.length, items: missing };
};
