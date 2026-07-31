'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class UserMetric extends Model {
    static associate(models) {
      UserMetric.belongsTo(models.users, {
        foreignKey: 'user_id',
        as: 'user',
      });

      UserMetric.belongsTo(models.metrics, {
        foreignKey: 'metric_id',
        as: 'metric',
      });
    }
  }

  UserMetric.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      metric_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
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
      modelName: 'user_metrics',
      freezeTableName: true,
      schema: 'public',
    }
  );

  return UserMetric;
};
