'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Metric extends Model {
    static associate(models) {
      Metric.belongsTo(models.metric_categories, { foreignKey: 'category_id', as: 'category' });
      Metric.belongsToMany(models.branches, {
        through: models.metric_branches,
        foreignKey: 'metric_id',
        otherKey: 'branch_id',
        as: 'branches',
      });
      Metric.belongsToMany(models.users, {
        through: models.user_metrics,
        foreignKey: 'metric_id',
        otherKey: 'user_id',
        as: 'users',
      });
      Metric.hasMany(models.targets, { foreignKey: 'metric_id', as: 'targets' });
      Metric.hasMany(models.daily_entries, { foreignKey: 'metric_id', as: 'entries' });
    }
  }

  Metric.init({
    name: { type: DataTypes.STRING, allowNull: false },
    category_id: { type: DataTypes.INTEGER, allowNull: false },
    uom: { type: DataTypes.STRING, allowNull: false },
    data_type: {
      type: DataTypes.ENUM('number', 'percentage', 'currency', 'count'),
      allowNull: false,
      defaultValue: 'number',
    },
    remarks_mandatory: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    higher_is_better: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    allow_future_date: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    capture_edd_due: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    edit_days: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    display_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    status: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    createdby: { type: DataTypes.STRING, allowNull: true },
    updatedby: { type: DataTypes.STRING, allowNull: true },
    isDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  }, {
    sequelize,
    modelName: 'metrics',
    freezeTableName: true,
    schema: 'public',
  });

  return Metric;
};
