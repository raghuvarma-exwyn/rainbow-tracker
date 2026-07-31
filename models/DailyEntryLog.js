'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DailyEntryLog extends Model {
    static associate(models) {
      DailyEntryLog.belongsTo(models.daily_entries, {
        foreignKey: 'daily_entry_id',
        as: 'entry',
      });
      DailyEntryLog.belongsTo(models.branches, {
        foreignKey: 'branch_id',
        as: 'branch',
      });
      DailyEntryLog.belongsTo(models.metrics, {
        foreignKey: 'metric_id',
        as: 'metric',
      });
    }
  }

  DailyEntryLog.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      daily_entry_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      branch_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      metric_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      entry_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      action: {
        type: DataTypes.STRING(20),
        allowNull: false,
      },
      old_actual_value: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: true,
      },
      new_actual_value: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: true,
      },
      old_remarks: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      new_remarks: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      old_due_dates: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      new_due_dates: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      changed_by: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'daily_entry_logs',
      freezeTableName: true,
      schema: 'public',
    }
  );

  return DailyEntryLog;
};
