'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DailyEntry extends Model {
    static associate(models) {
      DailyEntry.belongsTo(models.metrics, { foreignKey: 'metric_id', as: 'metric' });
      DailyEntry.belongsTo(models.branches, { foreignKey: 'branch_id', as: 'branch' });
      DailyEntry.hasMany(models.daily_entry_due_dates, {
        foreignKey: 'daily_entry_id',
        as: 'dueDates',
      });
      DailyEntry.hasMany(models.daily_entry_logs, {
        foreignKey: 'daily_entry_id',
        as: 'logs',
      });
    }
  }

  DailyEntry.init({
    entry_date: { type: DataTypes.DATEONLY, allowNull: false },
    branch_id: { type: DataTypes.INTEGER, allowNull: false },
    metric_id: { type: DataTypes.INTEGER, allowNull: false },
    actual_value: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
    remarks: { type: DataTypes.TEXT, allowNull: true },
    status: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    createdby: { type: DataTypes.STRING, allowNull: true },
    updatedby: { type: DataTypes.STRING, allowNull: true },
    isDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  }, {
    sequelize,
    modelName: 'daily_entries',
    freezeTableName: true,
    schema: 'public',
  });

  return DailyEntry;
};
