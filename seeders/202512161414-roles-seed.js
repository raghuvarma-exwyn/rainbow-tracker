'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.bulkInsert(
      { tableName: 'roles', schema: 'public' },
      [
        { role_name: 'Admin', createdAt: new Date(), updatedAt: new Date() },
        { role_name: 'Doctor', createdAt: new Date(), updatedAt: new Date() },
        { role_name: 'Patient', createdAt: new Date(), updatedAt: new Date() },
        { role_name: 'Staff', createdAt: new Date(), updatedAt: new Date() }
      ]
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete(
      { tableName: 'roles', schema: 'public' },
      null
    );
  }
};
