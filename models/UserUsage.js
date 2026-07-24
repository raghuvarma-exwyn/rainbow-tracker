'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class UserUsage extends Model {
    static associate(models) {
      // Optional future association
      // UserUsage.belongsTo(models.users, {
      //   foreignKey: 'user_id',
      //   targetKey: 'user_id',
      //   as: 'user'
      // });
    }
  }

  UserUsage.init({
    user_id: {
      type: DataTypes.STRING,
      allowNull: false
    },
    role: {
      type: DataTypes.STRING(20),
      allowNull: false
    },
    platform: {
      type: DataTypes.STRING(30),
      allowNull: true
    },
    last_active_at: {
      type: DataTypes.DATE,
      allowNull: true
    },
    session_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    isDeleted: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    }
  }, {
    sequelize,
    modelName: 'user_usage',
    freezeTableName: true,
    schema: 'public',
    indexes: [
      {
        unique: true,
        fields: ['user_id', 'platform']
      }
    ]
  });

  return UserUsage;
};
