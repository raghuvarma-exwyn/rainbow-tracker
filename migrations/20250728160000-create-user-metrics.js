'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'public';

    await queryInterface.createTable(
      { tableName: 'user_metrics', schema },
      {
        id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        user_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: { tableName: 'users', schema }, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        metric_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: { tableName: 'metrics', schema }, key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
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
      { tableName: 'user_metrics', schema },
      ['user_id', 'metric_id'],
      { unique: true, name: 'user_metrics_unique' }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable({ tableName: 'user_metrics', schema: 'public' });
  },
};
