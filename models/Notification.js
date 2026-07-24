'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Notification extends Model {
    static associate(models) {
      // define associations here if needed
    }
  }

  Notification.init({
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    user_type: {
      type: DataTypes.STRING,
      allowNull: false
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false
    },
    message: {
      type: DataTypes.STRING,
      allowNull: true
    },
    notification_type: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: null,
    },
    isRead: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: false,
    },
    status: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue : 1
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
    modelName: 'notifications',
    freezeTableName: true, // This will ensure the table name is exactly as defined
    schema: 'public' // This will ensure the table is created in the 'masters' schema
  });

  return Notification;
};
 