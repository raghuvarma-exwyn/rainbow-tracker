'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Role extends Model {
    static associate(models) {
      // One role can have many users
      Role.hasMany(models.users, {
        foreignKey: 'role_id',
        as: 'users'
      });
      Role.belongsToMany(models.permissions, {
        through: models.role_permissions,
        foreignKey: 'role_id',
        otherKey: 'permission_id',
        as: 'permissions'
      });
    }
  }

  Role.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      role_name: {
        type: DataTypes.STRING,
        allowNull: false
      },
      description: {
        type: DataTypes.STRING,
        allowNull: true
      },
      status: {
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
          defaultValue: 0,
      }
    },
    {
      sequelize,
      modelName: 'roles',
      freezeTableName: true,
      schema: 'public'
    }
  );

  return Role;
};
