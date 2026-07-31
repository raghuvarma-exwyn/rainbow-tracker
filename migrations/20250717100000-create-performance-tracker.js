'use strict';

const auditColumns = {
  status: { type: require('sequelize').INTEGER, allowNull: false, defaultValue: 1 },
  createdby: { type: require('sequelize').STRING, allowNull: true },
  updatedby: { type: require('sequelize').STRING, allowNull: true },
  createdAt: { allowNull: false, type: require('sequelize').DATE, defaultValue: require('sequelize').fn('NOW') },
  updatedAt: { allowNull: false, type: require('sequelize').DATE, defaultValue: require('sequelize').fn('NOW') },
  isDeleted: { type: require('sequelize').INTEGER, allowNull: false, defaultValue: 0 },
};

module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'public';
    const mastersSchema = 'masters';

    await queryInterface.createTable(
      { tableName: 'metric_categories', schema },
      {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        name: { type: Sequelize.STRING, allowNull: false },
        description: { type: Sequelize.TEXT, allowNull: true },
        ...auditColumns,
      }
    );

    await queryInterface.createTable(
      { tableName: 'metrics', schema },
      {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        name: { type: Sequelize.STRING, allowNull: false },
        category_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: { tableName: 'metric_categories', schema }, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'RESTRICT',
        },
        uom: { type: Sequelize.STRING, allowNull: false },
        data_type: {
          type: Sequelize.ENUM('number', 'percentage', 'currency', 'count'),
          allowNull: false,
          defaultValue: 'number',
        },
        remarks_mandatory: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        higher_is_better: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        allow_future_date: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        ...auditColumns,
      }
    );

    await queryInterface.createTable(
      { tableName: 'metric_branches', schema },
      {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        metric_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: { tableName: 'metrics', schema }, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        branch_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: { tableName: 'branches', schema: mastersSchema }, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        createdAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.fn('NOW') },
      }
    );

    await queryInterface.addIndex(
      { tableName: 'metric_branches', schema },
      ['metric_id', 'branch_id'],
      { unique: true, name: 'metric_branches_unique' }
    );

    await queryInterface.createTable(
      { tableName: 'targets', schema },
      {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        metric_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: { tableName: 'metrics', schema }, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        branch_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: { tableName: 'branches', schema: mastersSchema }, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        period_type: {
          type: Sequelize.ENUM('daily', 'weekly', 'monthly', 'annual'),
          allowNull: false,
          defaultValue: 'daily',
        },
        target_value: { type: Sequelize.DECIMAL(15, 2), allowNull: false },
        effective_from: { type: Sequelize.DATEONLY, allowNull: false },
        effective_to: { type: Sequelize.DATEONLY, allowNull: true },
        ...auditColumns,
      }
    );

    await queryInterface.createTable(
      { tableName: 'daily_entries', schema },
      {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        entry_date: { type: Sequelize.DATEONLY, allowNull: false },
        branch_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: { tableName: 'branches', schema: mastersSchema }, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'RESTRICT',
        },
        metric_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: { tableName: 'metrics', schema }, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'RESTRICT',
        },
        actual_value: { type: Sequelize.DECIMAL(15, 2), allowNull: false },
        remarks: { type: Sequelize.TEXT, allowNull: true },
        ...auditColumns,
      }
    );

    await queryInterface.addIndex(
      { tableName: 'daily_entries', schema },
      ['entry_date', 'branch_id', 'metric_id'],
      { unique: true, name: 'daily_entries_unique' }
    );
  },

  async down(queryInterface) {
    const schema = 'public';

    await queryInterface.dropTable({ tableName: 'daily_entries', schema });
    await queryInterface.dropTable({ tableName: 'targets', schema });
    await queryInterface.dropTable({ tableName: 'metric_branches', schema });
    await queryInterface.dropTable({ tableName: 'metrics', schema });
    await queryInterface.dropTable({ tableName: 'metric_categories', schema });
  },
};
