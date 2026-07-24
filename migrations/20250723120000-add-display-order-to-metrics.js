'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      { tableName: 'metrics', schema: 'public' },
      'display_order',
      {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      }
    );

    await queryInterface.sequelize.query(`
      UPDATE public.metrics
      SET display_order = id
      WHERE display_order = 0
    `);
  },

  async down(queryInterface) {
    await queryInterface.removeColumn(
      { tableName: 'metrics', schema: 'public' },
      'display_order'
    );
  },
};
