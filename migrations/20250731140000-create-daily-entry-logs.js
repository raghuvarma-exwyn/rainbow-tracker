'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'public';

    await queryInterface.createTable(
      { tableName: 'daily_entry_logs', schema },
      {
        id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        daily_entry_id: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: { tableName: 'daily_entries', schema }, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'SET NULL',
        },
        branch_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        metric_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
        },
        entry_date: {
          type: Sequelize.DATEONLY,
          allowNull: false,
        },
        action: {
          type: Sequelize.STRING(20),
          allowNull: false,
        },
        old_actual_value: {
          type: Sequelize.DECIMAL(15, 2),
          allowNull: true,
        },
        new_actual_value: {
          type: Sequelize.DECIMAL(15, 2),
          allowNull: true,
        },
        old_remarks: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        new_remarks: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        old_due_dates: {
          type: Sequelize.JSONB,
          allowNull: true,
        },
        new_due_dates: {
          type: Sequelize.JSONB,
          allowNull: true,
        },
        changed_by: {
          type: Sequelize.STRING,
          allowNull: true,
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
      { tableName: 'daily_entry_logs', schema },
      ['branch_id', 'entry_date'],
      { name: 'daily_entry_logs_branch_date_idx' }
    );

    await queryInterface.addIndex(
      { tableName: 'daily_entry_logs', schema },
      ['daily_entry_id'],
      { name: 'daily_entry_logs_entry_idx' }
    );

    await queryInterface.addIndex(
      { tableName: 'daily_entry_logs', schema },
      ['action'],
      { name: 'daily_entry_logs_action_idx' }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable({
      tableName: 'daily_entry_logs',
      schema: 'public',
    });
  },
};
