'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class MetricCategory extends Model {
    static associate(models) {
      MetricCategory.hasMany(models.metrics, {
        foreignKey: 'category_id',
        as: 'metrics',
      });
    }
  }

  MetricCategory.init({
    name: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    status: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    createdby: { type: DataTypes.STRING, allowNull: true },
    updatedby: { type: DataTypes.STRING, allowNull: true },
    isDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  }, {
    sequelize,
    modelName: 'metric_categories',
    freezeTableName: true,
    schema: 'public',
  });

  return MetricCategory;
};
