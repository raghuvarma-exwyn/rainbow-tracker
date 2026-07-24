'use strict';

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const permissions = [
      { module: 'performance-tracker', action: 'view' },
      { module: 'performance-tracker', action: 'create' },
      { module: 'performance-tracker', action: 'edit' },
      { module: 'performance-tracker', action: 'delete' },
    ].map((p) => ({ ...p, createdAt: now, updatedAt: now }));

    await queryInterface.bulkInsert(
      { tableName: 'permissions', schema: 'public' },
      permissions
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete(
      { tableName: 'permissions', schema: 'public' },
      { module: 'performance-tracker' }
    );
  },
};
