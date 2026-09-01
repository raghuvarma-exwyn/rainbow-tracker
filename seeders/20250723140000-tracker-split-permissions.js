'use strict';

const { TRACKER_MODULES } = require('../constants/trackerPermissions');

module.exports = {
  async up(queryInterface, Sequelize) {
    const now = new Date();
    const moduleNames = [
      TRACKER_MODULES.metricCategory,
      TRACKER_MODULES.metrics,
      TRACKER_MODULES.targets,
      TRACKER_MODULES.dailyEntry,
    ];
    const actions = ['view', 'create', 'edit', 'delete'];

    const rows = [];
    for (const module of moduleNames) {
      for (const action of actions) {
        rows.push({
          module,
          action,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    const [existing] = await queryInterface.sequelize.query(
      `SELECT module, action FROM permissions WHERE module IN (:modules)`,
      {
        replacements: { modules: moduleNames },
      }
    );

    const existingKeys = new Set(
      existing.map((row) => `${row.module}:${row.action}`)
    );
    const toInsert = rows.filter(
      (row) => !existingKeys.has(`${row.module}:${row.action}`)
    );

    if (toInsert.length === 0) return;

    await queryInterface.bulkInsert(
      { tableName: 'permissions', schema: 'public' },
      toInsert
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete(
      { tableName: 'permissions', schema: 'public' },
      {
        module: [
          TRACKER_MODULES.metricCategory,
          TRACKER_MODULES.metrics,
          TRACKER_MODULES.targets,
          TRACKER_MODULES.dailyEntry,
        ],
      }
    );
  },
};
