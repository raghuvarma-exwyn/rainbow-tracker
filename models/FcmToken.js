'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class FcmToken extends Model {
    static associate(models) {
      // Patient (User)
      FcmToken.belongsTo(models.users, {
        foreignKey: 'user_id',
        as: 'user',
        constraints: false
      });

      // Doctor
      FcmToken.belongsTo(models.doctors, {
        foreignKey: 'user_id',
        as: 'doctor',
        constraints: false
      });
    }
  }

  FcmToken.init({
    id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true
    },

    user_id: {
      type: DataTypes.STRING, // matches users.user_id / doctor_UID
      allowNull: false
    },

    role: {
      type: DataTypes.ENUM('patient', 'doctor'),
      allowNull: false
    },

    fcm_token: {
      type: DataTypes.TEXT,
      allowNull: false,
      unique: true
    },

    device_id: {
      type: DataTypes.STRING,
      allowNull: true
    },

    device_type: {
      type: DataTypes.STRING, // android / ios / web
      allowNull: true
    },

    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    },

    updatedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    }
  }, {
    sequelize,
    modelName: 'fcm_tokens',
    freezeTableName: true
  });

  return FcmToken;
};