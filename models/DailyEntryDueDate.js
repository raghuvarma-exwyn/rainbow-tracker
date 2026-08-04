'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DailyEntryDueDate extends Model {
    static associate(models) {
      DailyEntryDueDate.belongsTo(models.daily_entries, {
        foreignKey: 'daily_entry_id',
        as: 'entry',
      });
    }
  }

  DailyEntryDueDate.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      daily_entry_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      due_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      advance_taken: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      modelName: 'daily_entry_due_dates',
      freezeTableName: true,
      schema: 'public',
    }
  );

  return DailyEntryDueDate;
};
