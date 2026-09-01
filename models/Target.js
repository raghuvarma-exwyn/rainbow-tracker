'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Target extends Model {
    static associate(models) {
      Target.belongsTo(models.metrics, { foreignKey: 'metric_id', as: 'metric' });
      Target.belongsTo(models.branches, { foreignKey: 'branch_id', as: 'branch' });
    }
  }

  Target.init({
    metric_id: { type: DataTypes.INTEGER, allowNull: false },
    branch_id: { type: DataTypes.INTEGER, allowNull: false },
    period_type: {
      type: DataTypes.ENUM('daily', 'weekly', 'monthly', 'annual'),
      allowNull: false,
      defaultValue: 'daily',
    },
    target_value: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
    effective_from: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      get() {
        const value = this.getDataValue('effective_from');
        if (value === null || value === undefined || value === '') return value;
        if (typeof value === 'string') return value.slice(0, 10);
        // Avoid UTC day-shift when Sequelize returns a Date for DATEONLY
        return value.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      },
    },
    effective_to: {
      type: DataTypes.DATEONLY,
      allowNull: true,
      get() {
        const value = this.getDataValue('effective_to');
        if (value === null || value === undefined || value === '') return null;
        if (typeof value === 'string') return value.slice(0, 10);
        return value.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      },
    },
    status: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    createdby: { type: DataTypes.STRING, allowNull: true },
    updatedby: { type: DataTypes.STRING, allowNull: true },
    isDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  }, {
    sequelize,
    modelName: 'targets',
    freezeTableName: true,
    schema: 'public',
  });

  return Target;
};
