'use strict';

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const permissions = [
      { module: 'tracker', action: 'view' },
      { module: 'tracker', action: 'create' },
      { module: 'tracker', action: 'edit' },
      { module: 'tracker', action: 'delete' },
    ].map((p) => ({ ...p, createdAt: now, updatedAt: now }));

    await queryInterface.bulkInsert(
      { tableName: 'permissions', schema: 'public' },
      permissions
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete(
      { tableName: 'permissions', schema: 'public' },
      { module: 'tracker' }
    );
  },
};
