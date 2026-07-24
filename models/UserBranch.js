'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class UserBranch extends Model {
    static associate(models) {
      // Junction table relations
      UserBranch.belongsTo(models.users, {
        foreignKey: 'user_id',
        as: 'user'
      });

      UserBranch.belongsTo(models.branches, {
        foreignKey: 'branch_id',
        as: 'branch'
      });
    }
  }

  UserBranch.init({
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    branch_id: {
      type: DataTypes.INTEGER,
      allowNull: false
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
    }
  }, {
    sequelize,
    modelName: 'user_branches',
    freezeTableName: true,
    schema: 'public'
  });

  return UserBranch;
};