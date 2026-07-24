const {
  targets: Target,
  metrics: Metric,
  branches: Branch,
  metric_categories: MetricCategory,
} = require('../../models');
const { Op } = require('sequelize');
const { findApplicableTarget } = require('../../utils/performanceTracker.helper');
const { paginationMeta } = require('../../utils/trackerResponse.helper');

exports.createTarget = async (payload) => {
  return Target.create(payload);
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
  await target.update(payload);
  return target;
};

exports.deleteTarget = async (id, updatedby) => {
  const target = await Target.findOne({ where: { id, isDeleted: 0 } });
  if (!target) return null;
  await target.update({ isDeleted: 1, updatedby });
  return target;
};

exports.getDailyTargetValue = async (metricId, branchId, date) => {
  const targets = await Target.findAll({
    where: {
      metric_id: metricId,
      branch_id: branchId,
      isDeleted: 0,
      status: 1,
      period_type: 'daily',
      effective_from: { [Op.lte]: date },
      [Op.or]: [{ effective_to: null }, { effective_to: { [Op.gte]: date } }],
    },
    order: [['effective_from', 'DESC']],
  });

  const match = findApplicableTarget(targets, date, 'daily');
  return match ? parseFloat(match.target_value) : null;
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

  const dailyVal = await exports.getDailyTargetValue(metricId, branchId, monthStart);
  if (dailyVal !== null) return parseFloat((dailyVal * daysInMonth).toFixed(2));

  return null;
};
