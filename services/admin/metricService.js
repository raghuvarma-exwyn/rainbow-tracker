const {
  metrics: Metric,
  metric_categories: MetricCategory,
  branches: Branch,
  metric_branches: MetricBranch,
  sequelize,
} = require('../../models');
const { Op } = require('sequelize');
const { paginationMeta } = require('../../utils/trackerResponse.helper');

function normalizeMetricFlags(payload) {
  if (payload.allowFutureDate !== undefined && payload.allow_future_date === undefined) {
    payload.allow_future_date = payload.allowFutureDate;
  }
  delete payload.allowFutureDate;

  if (payload.captureEddDue !== undefined && payload.capture_edd_due === undefined) {
    payload.capture_edd_due = payload.captureEddDue;
  }
  delete payload.captureEddDue;

  if (payload.editDays !== undefined && payload.edit_days === undefined) {
    payload.edit_days = payload.editDays;
  }
  delete payload.editDays;
}

exports.createMetric = async (payload, branchIds = []) => {
  normalizeMetricFlags(payload);

  const category = await MetricCategory.findOne({
    where: { id: payload.category_id, isDeleted: 0, status: 1 },
  });
  if (!category) {
    const err = new Error('Invalid metric category');
    err.statusCode = 400;
    throw err;
  }

  const t = await sequelize.transaction();
  try {
    const metric = await Metric.create(payload, { transaction: t });
    if (branchIds.length) {
      await MetricBranch.bulkCreate(
        branchIds.map((branch_id) => ({ metric_id: metric.id, branch_id })),
        { transaction: t }
      );
    }
    await t.commit();
    return exports.getMetricById(metric.id);
  } catch (err) {
    await t.rollback();
    throw err;
  }
};

exports.getMetrics = async (filters = {}) => {
  const { page = 1, pageSize = 10, search, categoryId, branchId, status } = filters;
  const where = { isDeleted: 0 };

  if (search) where.name = { [Op.iLike]: `%${search}%` };
  if (categoryId) where.category_id = categoryId;
  if (status !== undefined) where.status = status;

  const { rows, count } = await Metric.findAndCountAll({
    where,
    include: [
      { model: MetricCategory, as: 'category', required: false },
      {
        model: Branch,
        as: 'branches',
        through: { attributes: [] },
        required: !!branchId,
        ...(branchId ? { where: { id: branchId, isDeleted: 0 } } : { where: { isDeleted: 0 } }),
      },
    ],
    distinct: true,
    limit: Number(pageSize),
    offset: (page - 1) * pageSize,
    order: [['display_order', 'ASC'], ['id', 'ASC']],
  });

  return { items: rows, pagination: paginationMeta(count, page, pageSize) };
};

exports.updateOrder = async (orders) => {
  const transaction = await sequelize.transaction();

  try {
    for (const item of orders) {
      await Metric.update(
        { display_order: item.display_order },
        {
          where: { id: item.id, isDeleted: 0 },
          transaction,
        }
      );
    }

    await transaction.commit();
    return true;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

exports.getMetricById = async (id) => {
  return Metric.findOne({
    where: { id, isDeleted: 0 },
    include: [
      { model: MetricCategory, as: 'category' },
      { model: Branch, as: 'branches', through: { attributes: [] }, where: { isDeleted: 0 }, required: false },
    ],
  });
};

exports.updateMetric = async (id, payload, branchIds) => {
  normalizeMetricFlags(payload);

  const t = await sequelize.transaction();
  try {
    const metric = await Metric.findOne({ where: { id, isDeleted: 0 }, transaction: t });
    if (!metric) {
      await t.rollback();
      return null;
    }

    if (payload.category_id) {
      const category = await MetricCategory.findOne({
        where: { id: payload.category_id, isDeleted: 0 },
        transaction: t,
      });
      if (!category) {
        const err = new Error('Invalid metric category');
        err.statusCode = 400;
        throw err;
      }
    }

    await metric.update(payload, { transaction: t });

    if (Array.isArray(branchIds)) {
      await MetricBranch.destroy({ where: { metric_id: id }, transaction: t });
      if (branchIds.length) {
        await MetricBranch.bulkCreate(
          branchIds.map((branch_id) => ({ metric_id: id, branch_id })),
          { transaction: t }
        );
      }
    }

    await t.commit();
    return exports.getMetricById(id);
  } catch (err) {
    await t.rollback();
    throw err;
  }
};

exports.deleteMetric = async (id, updatedby) => {
  const metric = await Metric.findOne({ where: { id, isDeleted: 0 } });
  if (!metric) return null;
  await metric.update({ isDeleted: 1, updatedby });
  return metric;
};
