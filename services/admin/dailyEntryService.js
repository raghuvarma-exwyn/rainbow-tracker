const {
  daily_entries: DailyEntry,
  metrics: Metric,
  branches: Branch,
  metric_categories: MetricCategory,
  metric_branches: MetricBranch,
  sequelize,
} = require('../../models');
const { Op } = require('sequelize');
const targetService = require('./targetService');
const { evaluatePerformance, dayjs, TZ, todayInTz, nowInTz } = require('../../utils/performanceTracker.helper');
const { paginationMeta } = require('../../utils/trackerResponse.helper');

async function validateEntryPayload({ metric_id, branch_id, actual_value, remarks, entry_date }) {
  if (entry_date && entry_date !== todayInTz()) {
    const err = new Error('Daily entries can only be added for today');
    err.statusCode = 400;
    throw err;
  }

  const metric = await Metric.findOne({
    where: { id: metric_id, isDeleted: 0, status: 1 },
    include: [{ model: Branch, as: 'branches', where: { id: branch_id, isDeleted: 0 }, required: true }],
  });

  if (!metric) {
    const err = new Error('Metric not found or not mapped to this branch');
    err.statusCode = 400;
    throw err;
  }

  if (metric.remarks_mandatory && !remarks?.trim()) {
    const err = new Error(`Remarks are mandatory for metric "${metric.name}"`);
    err.statusCode = 400;
    throw err;
  }

  if (actual_value === undefined || actual_value === null || Number.isNaN(parseFloat(actual_value))) {
    const err = new Error('Valid actual_value is required');
    err.statusCode = 400;
    throw err;
  }

  return metric;
}

exports.createEntry = async (payload) => {
  await validateEntryPayload(payload);

  const existing = await DailyEntry.findOne({
    where: {
      entry_date: payload.entry_date,
      branch_id: payload.branch_id,
      metric_id: payload.metric_id,
      isDeleted: 0,
    },
  });

  if (existing) {
    const err = new Error('Entry already exists for this date, branch, and metric');
    err.statusCode = 409;
    throw err;
  }

  return DailyEntry.create(payload);
};

exports.createBulkEntries = async ({ entry_date, branch_id, entries, createdby }) => {
  if (entry_date !== todayInTz()) {
    const err = new Error('Daily entries can only be added for today');
    err.statusCode = 400;
    throw err;
  }

  const t = await sequelize.transaction();
  const results = { created: [], updated: [], errors: [] };

  try {
    for (const item of entries) {
      try {
        const payload = {
          entry_date,
          branch_id,
          metric_id: item.metric_id,
          actual_value: item.actual_value,
          remarks: item.remarks || null,
          createdby,
        };
        await validateEntryPayload(payload);

        const existing = await DailyEntry.findOne({
          where: { entry_date, branch_id, metric_id: item.metric_id, isDeleted: 0 },
          transaction: t,
        });

        if (existing) {
          await existing.update(
            { actual_value: item.actual_value, remarks: item.remarks || null, updatedby: createdby },
            { transaction: t }
          );
          results.updated.push(existing.id);
        } else {
          const created = await DailyEntry.create(payload, { transaction: t });
          results.created.push(created.id);
        }
      } catch (err) {
        results.errors.push({ metric_id: item.metric_id, message: err.message });
      }
    }

    await t.commit();
    return results;
  } catch (err) {
    await t.rollback();
    throw err;
  }
};

exports.getEntries = async (filters = {}) => {
  const { page = 1, pageSize = 20, entryDate, branchId, metricId, startDate, endDate } = filters;
  const where = { isDeleted: 0 };

  if (entryDate) where.entry_date = entryDate;
  if (branchId) where.branch_id = branchId;
  if (metricId) where.metric_id = metricId;
  if (startDate && endDate) where.entry_date = { [Op.between]: [startDate, endDate] };
  else if (startDate) where.entry_date = { [Op.gte]: startDate };
  else if (endDate) where.entry_date = { [Op.lte]: endDate };

  const { rows, count } = await DailyEntry.findAndCountAll({
    where,
    include: [
      { model: Metric, as: 'metric', include: [{ model: MetricCategory, as: 'category' }] },
      { model: Branch, as: 'branch', where: { isDeleted: 0 }, required: false },
    ],
    limit: Number(pageSize),
    offset: (page - 1) * pageSize,
    order: [['entry_date', 'DESC'], ['id', 'DESC']],
  });

  return { items: rows, pagination: paginationMeta(count, page, pageSize) };
};

exports.getEntryById = async (id) => {
  return DailyEntry.findOne({
    where: { id, isDeleted: 0 },
    include: [
      { model: Metric, as: 'metric' },
      { model: Branch, as: 'branch' },
    ],
  });
};

exports.getEntryForm = async (branchId, entryDate) => {
  const mappings = await MetricBranch.findAll({
    where: { branch_id: branchId },
    include: [{
      model: Metric,
      as: 'metric',
      where: { isDeleted: 0, status: 1 },
      include: [{ model: MetricCategory, as: 'category' }],
    }],
    order: [
      [{ model: Metric, as: 'metric' }, 'display_order', 'ASC'],
      [{ model: Metric, as: 'metric' }, 'id', 'ASC'],
    ],
  });

  const entries = await DailyEntry.findAll({
    where: { branch_id: branchId, entry_date: entryDate, isDeleted: 0 },
  });
  const entryMap = Object.fromEntries(entries.map((e) => [e.metric_id, e]));

  const items = await Promise.all(
    mappings.map(async (mapping) => {
      const metric = mapping.metric;
      if (!metric) return null;
      const targetValue = await targetService.getDailyTargetValue(metric.id, branchId, entryDate);
      const existing = entryMap[metric.id];
      return {
        metric,
        entry: existing || null,
        targetValue,
        evaluation: existing
          ? evaluatePerformance(existing.actual_value, targetValue, metric.higher_is_better)
          : null,
      };
    })
  );

  return { branchId, entryDate, items: items.filter(Boolean) };
};

exports.updateEntry = async (id, payload) => {
  const entry = await DailyEntry.findOne({ where: { id, isDeleted: 0 } });
  if (!entry) return null;

  await validateEntryPayload({
    metric_id: entry.metric_id,
    branch_id: entry.branch_id,
    actual_value: payload.actual_value ?? entry.actual_value,
    remarks: payload.remarks !== undefined ? payload.remarks : entry.remarks,
  });

  await entry.update(payload);
  return entry;
};

exports.deleteEntry = async (id, updatedby) => {
  const entry = await DailyEntry.findOne({ where: { id, isDeleted: 0 } });
  if (!entry) return null;
  await entry.update({ isDeleted: 1, updatedby });
  return entry;
};

exports.evaluateDaily = async (filters = {}) => {
  const { entryDate, branchId, metricId, regionId } = filters;
  const date = entryDate || todayInTz();

  const entryWhere = { entry_date: date, isDeleted: 0 };
  if (branchId) entryWhere.branch_id = branchId;
  if (metricId) entryWhere.metric_id = metricId;

  const branchWhere = { isDeleted: 0, status: 1 };
  if (regionId) branchWhere.region_id = regionId;

  const entries = await DailyEntry.findAll({
    where: entryWhere,
    include: [
      { model: Metric, as: 'metric', include: [{ model: MetricCategory, as: 'category' }] },
      { model: Branch, as: 'branch', where: branchWhere },
    ],
  });

  const items = await Promise.all(
    entries.map(async (entry) => {
      const targetValue = await targetService.getDailyTargetValue(
        entry.metric_id,
        entry.branch_id,
        date
      );
      const evaluation = evaluatePerformance(
        entry.actual_value,
        targetValue,
        entry.metric.higher_is_better
      );
      return { entry, targetValue, ...evaluation };
    })
  );

  return {
    date,
    summary: {
      totalMetrics: items.length,
      achieved: items.filter((r) => r.isAchieved).length,
      missed: items.filter((r) => r.isMissed).length,
      nearTarget: items.filter((r) => r.isNearTarget).length,
      overallAchievementPct: items.length
        ? parseFloat((items.reduce((s, r) => s + r.achievementPct, 0) / items.length).toFixed(2))
        : 0,
    },
    items,
  };
};

exports.evaluateMonthly = async (filters = {}) => {
  const { year, month, branchId, metricId, regionId } = filters;
  const y = Number(year) || nowInTz().year();
  const m = Number(month) || nowInTz().month() + 1;
  const monthStart = dayjs.tz(`${y}-${String(m).padStart(2, '0')}-01`, TZ);
  const daysInMonth = monthStart.daysInMonth();
  const startDate = monthStart.format('YYYY-MM-DD');
  const endDate = monthStart.endOf('month').format('YYYY-MM-DD');

  const entryWhere = { entry_date: { [Op.between]: [startDate, endDate] }, isDeleted: 0 };
  if (branchId) entryWhere.branch_id = branchId;
  if (metricId) entryWhere.metric_id = metricId;

  const branchWhere = { isDeleted: 0, status: 1 };
  if (regionId) branchWhere.region_id = regionId;

  const entries = await DailyEntry.findAll({
    where: entryWhere,
    include: [
      { model: Metric, as: 'metric' },
      { model: Branch, as: 'branch', where: branchWhere },
    ],
  });

  const grouped = {};
  for (const entry of entries) {
    const key = `${entry.branch_id}_${entry.metric_id}`;
    if (!grouped[key]) {
      grouped[key] = {
        branch: entry.branch,
        metric: entry.metric,
        branch_id: entry.branch_id,
        metric_id: entry.metric_id,
        cumulativeActual: 0,
        daysWithData: 0,
        daysAchieved: 0,
        daysMissed: 0,
      };
    }
    grouped[key].cumulativeActual += parseFloat(entry.actual_value);
    grouped[key].daysWithData += 1;

    const dailyTarget = await targetService.getDailyTargetValue(
      entry.metric_id,
      entry.branch_id,
      entry.entry_date
    );
    const dailyEval = evaluatePerformance(entry.actual_value, dailyTarget, entry.metric.higher_is_better);
    if (dailyEval.isAchieved) grouped[key].daysAchieved += 1;
    if (dailyEval.isMissed) grouped[key].daysMissed += 1;
  }

  const items = await Promise.all(
    Object.values(grouped).map(async (g) => {
      const monthlyTarget = await targetService.getMonthlyTargetValue(
        g.metric_id,
        g.branch_id,
        y,
        m,
        daysInMonth
      );
      const evaluation = evaluatePerformance(g.cumulativeActual, monthlyTarget, g.metric.higher_is_better);
      return {
        branch: g.branch,
        metric: g.metric,
        cumulativeActual: parseFloat(g.cumulativeActual.toFixed(2)),
        monthlyTarget,
        daysWithData: g.daysWithData,
        daysAchieved: g.daysAchieved,
        daysMissed: g.daysMissed,
        variance: evaluation.difference,
        ...evaluation,
      };
    })
  );

  return {
    year: y,
    month: m,
    summary: {
      totalCombinations: items.length,
      achieved: items.filter((i) => i.isAchieved).length,
      missed: items.filter((i) => i.isMissed).length,
      overallAchievementPct: items.length
        ? parseFloat((items.reduce((s, i) => s + i.achievementPct, 0) / items.length).toFixed(2))
        : 0,
    },
    items,
  };
};
