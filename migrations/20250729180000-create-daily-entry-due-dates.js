'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'public';

    await queryInterface.createTable(
      { tableName: 'daily_entry_due_dates', schema },
      {
        id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        daily_entry_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: { tableName: 'daily_entries', schema }, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        due_date: {
          type: Sequelize.DATEONLY,
          allowNull: false,
        },
        createdAt: {
          allowNull: false,
          type: Sequelize.DATE,
          defaultValue: Sequelize.fn('NOW'),
        },
        updatedAt: {
          allowNull: false,
          type: Sequelize.DATE,
          defaultValue: Sequelize.fn('NOW'),
        },
      }
    );

    await queryInterface.addIndex(
      { tableName: 'daily_entry_due_dates', schema },
      ['daily_entry_id'],
      { name: 'daily_entry_due_dates_entry_idx' }
    );

    await queryInterface.addIndex(
      { tableName: 'daily_entry_due_dates', schema },
      ['due_date'],
      { name: 'daily_entry_due_dates_due_date_idx' }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable({
      tableName: 'daily_entry_due_dates',
      schema: 'public',
    });
  },
};
