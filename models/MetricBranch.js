'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class MetricBranch extends Model {
    static associate(models) {
      MetricBranch.belongsTo(models.metrics, { foreignKey: 'metric_id', as: 'metric' });
      MetricBranch.belongsTo(models.branches, { foreignKey: 'branch_id', as: 'branch' });
    }
  }

  MetricBranch.init({
    metric_id: { type: DataTypes.INTEGER, allowNull: false },
    branch_id: { type: DataTypes.INTEGER, allowNull: false },
  }, {
    sequelize,
    modelName: 'metric_branches',
    freezeTableName: true,
    schema: 'public',
  });

  return MetricBranch;
};
