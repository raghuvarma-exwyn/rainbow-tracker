'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('metrics');
    if (!table.capture_edd_due) {
      await queryInterface.addColumn('metrics', 'capture_edd_due', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      });
    }

    // Existing allow_future_date metrics were EDD Lead capture — preserve that behavior.
    await queryInterface.sequelize.query(`
      UPDATE metrics
      SET capture_edd_due = TRUE
      WHERE allow_future_date = TRUE
        AND ("isDeleted" = 0 OR "isDeleted" IS NULL)
    `);
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable('metrics');
    if (table.capture_edd_due) {
      await queryInterface.removeColumn('metrics', 'capture_edd_due');
    }
  },
};
