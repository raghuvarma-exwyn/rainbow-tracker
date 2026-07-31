'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class User extends Model {
    static associate(models) {
      // define associations here if needed
      User.belongsTo(models.roles, {
        foreignKey: 'role_id',
        as: 'role'
      });
      User.hasMany(models.fcm_tokens, {
        foreignKey: 'user_id',
        sourceKey: 'user_id',
        as: 'fcm_tokens'
      });
      User.belongsToMany(models.branches, {
        through: models.user_branches,
        foreignKey: 'user_id',
        otherKey: 'branch_id',
        as: 'branches'
      });
      User.belongsToMany(models.metrics, {
        through: models.user_metrics,
        foreignKey: 'user_id',
        otherKey: 'metric_id',
        as: 'metrics'
      });
    }
  }

  User.init({
    user_id: {
      type: DataTypes.STRING,
      allowNull: true
    },
    user_type: {
      type: DataTypes.ENUM('mobile', 'staff'),
      allowNull: false,
      defaultValue: 'mobile'
    },
    role_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'roles',
        key: 'id'
      }
    },
    first_name: {
      type: DataTypes.STRING,
      allowNull: true
    },
    middle_name: {
      type: DataTypes.STRING, 
      allowNull: true
    },
    last_name: {
      type: DataTypes.STRING,
      allowNull: true
    },
    gender: {
      type: DataTypes.STRING,
      allowNull: true
    },
    mobile_no: {
      type: DataTypes.STRING,
      allowNull: false
    },
    email_id: {
      type: DataTypes.STRING,
      allowNull: true
    },
    device_id: {
      type: DataTypes.STRING,
      allowNull: true
    },
    mpin: {
      type: DataTypes.STRING,
      allowNull: true
    },
    app_version: {
      type: DataTypes.STRING,
      allowNull: true
    },
    reset_password: {
      type: DataTypes.STRING,
      allowNull: true
    },
    mobile_login: {
      type: DataTypes.STRING,
      allowNull: true
    },
    password: {
        type: DataTypes.STRING,
        allowNull: true
    },
    otp: {
      type: DataTypes.STRING,
      allowNull: true
    },
    otp_expiry: {
      type: DataTypes.DATE,
      allowNull: true
    },
    otp_attempts: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    otp_resend_at: {
      type: DataTypes.DATE,
      allowNull: true
    },
    status: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue : 1
    },
    ip_address: {
      type: DataTypes.STRING(45),
        allowNull: true
    },
    browser: {
      type: DataTypes.STRING(100),
        allowNull: true
    },
    os: {
      type: DataTypes.STRING(100),
        allowNull: true
    },
    device_type: {
      type: DataTypes.STRING(30),
        allowNull: true
    },
    timezone: {
      type: DataTypes.STRING(50),
        allowNull: true
    },
    screen_resolution: {
      type: DataTypes.STRING(20),
        allowNull: true
    }, 
    createdby: {
        type: DataTypes.STRING,
        allowNull: true
    },
    updatedby: {
        type: DataTypes.STRING,
        allowNull : true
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
    isDeleted: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
    }
  }, {
    sequelize,
    modelName: 'users',
    freezeTableName: true, // This will ensure the table name is exactly as defined
    schema: 'public' // This will ensure the table is created in the 'masters' schema
  });

  return User;
};
 