'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      { tableName: 'daily_entry_due_dates', schema: 'public' },
      'advance_taken',
      {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      }
    );
  },

  async down(queryInterface) {
    await queryInterface.removeColumn(
      { tableName: 'daily_entry_due_dates', schema: 'public' },
      'advance_taken'
    );
  },
};
