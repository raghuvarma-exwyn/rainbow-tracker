'use strict';
module.exports = (sequelize, DataTypes) => {
  const SchedulerLog = sequelize.define('scheduler_logs', {
    job_name: {
      type: DataTypes.STRING,
      allowNull: false
    },
    status: {
      type: DataTypes.STRING, // STARTED | SUCCESS | FAILED
      allowNull: false
    },
    started_at: {
      type: DataTypes.DATE,
      allowNull: false
    },
    finished_at: {
      type: DataTypes.DATE,
      allowNull: true
    },
    error_message: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    duration_ms: {
      type: DataTypes.INTEGER,
      allowNull: true
    }
  }, {
        sequelize,
        modelName: 'scheduler_logs',
        freezeTableName: true, // This will ensure the table name is exactly as defined
        schema: 'masters' // This will ensure the table is created in the 'masters' schema
    });

  return SchedulerLog;
};
