'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable({ tableName: 'metrics', schema: 'public' });
    if (!table.edit_days) {
      await queryInterface.addColumn(
        { tableName: 'metrics', schema: 'public' },
        'edit_days',
        {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        }
      );
    }
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable({ tableName: 'metrics', schema: 'public' });
    if (table.edit_days) {
      await queryInterface.removeColumn(
        { tableName: 'metrics', schema: 'public' },
        'edit_days'
      );
    }
  },
};
