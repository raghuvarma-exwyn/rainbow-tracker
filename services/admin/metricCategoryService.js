const { metric_categories: MetricCategory } = require('../../models');
const { Op } = require('sequelize');
const { paginationMeta } = require('../../utils/trackerResponse.helper');

exports.createMetricCategory = async (payload) => {
  return MetricCategory.create({
    name: payload.name,
    description: payload.description || null,
    status: payload.status ?? 1,
    createdby: payload.createdby || '',
  });
};

exports.getMetricCategories = async (filters = {}) => {
  const { page = 1, pageSize = 50, search, status } = filters;
  const where = { isDeleted: 0 };

  if (search) where.name = { [Op.iLike]: `%${search}%` };
  if (status !== undefined) where.status = status;

  const { rows, count } = await MetricCategory.findAndCountAll({
    where,
    limit: Number(pageSize),
    offset: (page - 1) * pageSize,
    order: [['name', 'ASC']],
  });

  return { items: rows, pagination: paginationMeta(count, page, pageSize) };
};

exports.getMetricCategoryById = async (id) => {
  return MetricCategory.findOne({ where: { id, isDeleted: 0 } });
};

exports.updateMetricCategory = async (id, payload) => {
  const category = await MetricCategory.findOne({ where: { id, isDeleted: 0 } });
  if (!category) return null;
  await category.update(payload);
  return category;
};

exports.deleteMetricCategory = async (id, updatedby) => {
  const category = await MetricCategory.findOne({ where: { id, isDeleted: 0 } });
  if (!category) return null;
  await category.update({ isDeleted: 1, updatedby });
  return category;
};
