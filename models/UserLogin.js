'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class UserLogin extends Model {
    static associate(models) {
      // Optional association if you want later
      // UserLogin.belongsTo(models.users, {
      //   foreignKey: 'user_id',
      //   targetKey: 'user_id',
      //   as: 'user'
      // });
      UserLogin.belongsTo(models.doctors, {
        foreignKey: 'user_id',
        targetKey: 'new_doctor_UID',
        as: 'doctor'
      });
    }
  }

  UserLogin.init({
    user_id: {
      type: DataTypes.STRING,
      allowNull: false
    },
    role: {
      type: DataTypes.STRING(20), // patient / doctor / admin
      allowNull: false
    },
    platform: {
      type: DataTypes.STRING(30), // android / ios / web_patient / web_doctor
      allowNull: true
    },
    os: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    app_version: {
      type: DataTypes.STRING(20),
      allowNull: true
    },
    device_id: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    ip_address: {
      type: DataTypes.STRING(45),
      allowNull: true
    },
    browser: {
      type: DataTypes.STRING(100),
      allowNull: true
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
    modelName: 'user_logins',
    freezeTableName: true,
    schema: 'public'
  });

  return UserLogin;
};
