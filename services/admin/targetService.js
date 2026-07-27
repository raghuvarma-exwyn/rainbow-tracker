const {
  targets: Target,
  metrics: Metric,
  branches: Branch,
  metric_categories: MetricCategory,
  sequelize,
} = require('../../models');
const { Op } = require('sequelize');
const {
  findApplicableTarget,
  safeFormatDate,
  todayInTz,
  dayjs,
  TZ,
} = require('../../utils/performanceTracker.helper');
const { paginationMeta } = require('../../utils/trackerResponse.helper');

function badRequest(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function yesterdayInTz() {
  return dayjs().tz(TZ).subtract(1, 'day').format('YYYY-MM-DD');
}

/**
 * Strip client date fields — effective dates are system-managed on create.
 * On update, only normalize if explicitly provided (legacy); prefer leaving dates alone.
 */
function pickTargetFields(payload) {
  const data = { ...payload };
  if (data.effectiveFrom !== undefined && data.effective_from === undefined) {
    data.effective_from = data.effectiveFrom;
  }
  if (data.effectiveTo !== undefined && data.effective_to === undefined) {
    data.effective_to = data.effectiveTo;
  }
  delete data.effectiveFrom;
  delete data.effectiveTo;
  return data;
}

/**
 * Close currently open targets for the same metric/branch/period.
 * Previous open row gets effective_to = yesterday (day before the new target starts).
 */
async function closePreviousTargets({ metric_id, branch_id, period_type, today, yesterday, updatedby, transaction }) {
  const previous = await Target.findAll({
    where: {
      metric_id,
      branch_id,
      period_type,
      isDeleted: 0,
      [Op.or]: [{ effective_to: null }, { effective_to: { [Op.gte]: today } }],
    },
    transaction,
  });

  for (const row of previous) {
    const from = safeFormatDate(row.effective_from);
    if (from && from <= yesterday) {
      await row.update({ effective_to: yesterday, updatedby }, { transaction });
    } else {
      // Same-day supersede — cannot set to yesterday without invalidating the range
      await row.update({ isDeleted: 1, updatedby }, { transaction });
    }
  }
}

exports.createTarget = async (payload) => {
  const data = pickTargetFields(payload);
  const today = todayInTz();
  const yesterday = yesterdayInTz();

  if (!data.metric_id || !data.branch_id) {
    throw badRequest('metric_id and branch_id are required');
  }

  data.period_type = data.period_type || 'daily';
  data.effective_from = today;
  data.effective_to = null;

  const t = await sequelize.transaction();
  try {
    await closePreviousTargets({
      metric_id: data.metric_id,
      branch_id: data.branch_id,
      period_type: data.period_type,
      today,
      yesterday,
      updatedby: data.createdby || data.updatedby,
      transaction: t,
    });

    const created = await Target.create(data, { transaction: t });
    await t.commit();
    return created;
  } catch (err) {
    await t.rollback();
    throw err;
  }
};

exports.getTargets = async (filters = {}) => {
  const { page = 1, pageSize = 10, metricId, branchId, periodType, status } = filters;
  const where = { isDeleted: 0 };

  if (metricId) where.metric_id = metricId;
  if (branchId) where.branch_id = branchId;
  if (periodType) where.period_type = periodType;
  if (status !== undefined) where.status = status;

  const { rows, count } = await Target.findAndCountAll({
    where,
    include: [
      { model: Metric, as: 'metric', include: [{ model: MetricCategory, as: 'category' }] },
      { model: Branch, as: 'branch', where: { isDeleted: 0 }, required: false },
    ],
    limit: Number(pageSize),
    offset: (page - 1) * pageSize,
    order: [['effective_from', 'DESC']],
  });

  return { items: rows, pagination: paginationMeta(count, page, pageSize) };
};

exports.getTargetById = async (id) => {
  return Target.findOne({
    where: { id, isDeleted: 0 },
    include: [
      { model: Metric, as: 'metric' },
      { model: Branch, as: 'branch' },
    ],
  });
};

exports.updateTarget = async (id, payload) => {
  const target = await Target.findOne({ where: { id, isDeleted: 0 } });
  if (!target) return null;

  // Effective dates are owned by create/versioning — do not let edit change them
  const data = pickTargetFields(payload);
  delete data.effective_from;
  delete data.effective_to;
  delete data.metric_id;
  delete data.branch_id;
  delete data.period_type;

  await target.update(data);
  return target;
};

exports.deleteTarget = async (id, updatedby) => {
  const target = await Target.findOne({ where: { id, isDeleted: 0 } });
  if (!target) return null;
  await target.update({ isDeleted: 1, updatedby });
  return target;
};

/**
 * Load all daily targets that overlap a date range (for batch resolution).
 */
exports.loadDailyTargetsForRange = async ({ branchIds, metricIds, startDate, endDate }) => {
  const where = {
    isDeleted: 0,
    status: 1,
    period_type: 'daily',
    effective_from: { [Op.lte]: endDate },
    [Op.or]: [{ effective_to: null }, { effective_to: { [Op.gte]: startDate } }],
  };

  if (branchIds?.length) where.branch_id = { [Op.in]: branchIds };
  if (metricIds?.length) where.metric_id = { [Op.in]: metricIds };

  return Target.findAll({
    where,
    order: [['effective_from', 'DESC']],
  });
};

/**
 * Resolve the target value effective on a given date from a preloaded list
 * (includes historical / previous target versions).
 */
exports.resolveDailyTargetValue = (targets, metricId, branchId, date) => {
  const candidates = (targets || []).filter(
    (t) => Number(t.metric_id) === Number(metricId) && Number(t.branch_id) === Number(branchId)
  );
  const match = findApplicableTarget(candidates, date, 'daily');
  return match ? parseFloat(match.target_value) : null;
};

exports.getDailyTargetValue = async (metricId, branchId, date) => {
  const targets = await exports.loadDailyTargetsForRange({
    branchIds: [branchId],
    metricIds: [metricId],
    startDate: date,
    endDate: date,
  });
  return exports.resolveDailyTargetValue(targets, metricId, branchId, date);
};

exports.getMonthlyTargetValue = async (metricId, branchId, year, month, daysInMonth) => {
  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
  const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

  const monthlyTarget = await Target.findOne({
    where: {
      metric_id: metricId,
      branch_id: branchId,
      period_type: 'monthly',
      isDeleted: 0,
      status: 1,
      effective_from: { [Op.lte]: monthEnd },
      [Op.or]: [{ effective_to: null }, { effective_to: { [Op.gte]: monthStart } }],
    },
    order: [['effective_from', 'DESC']],
  });

  if (monthlyTarget) return parseFloat(monthlyTarget.target_value);

  // Sum day-wise daily targets so mid-month target changes are respected
  const dailyTargets = await exports.loadDailyTargetsForRange({
    branchIds: [branchId],
    metricIds: [metricId],
    startDate: monthStart,
    endDate: monthEnd,
  });

  let total = 0;
  let daysWithTarget = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const val = exports.resolveDailyTargetValue(dailyTargets, metricId, branchId, date);
    if (val !== null) {
      total += val;
      daysWithTarget += 1;
    }
  }

  if (daysWithTarget > 0) return parseFloat(total.toFixed(2));
  return null;
};
