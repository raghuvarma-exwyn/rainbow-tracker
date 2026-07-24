'use strict';

/** Migrates metric categories from masters.categories to dedicated metric_categories table. */
module.exports = {
  async up(queryInterface, Sequelize) {
    const schema = 'public';
    const mastersSchema = 'masters';

    const tableExists = async (tableName, tableSchema) => {
      const [rows] = await queryInterface.sequelize.query(
        `SELECT to_regclass('${tableSchema}.${tableName}') AS reg`
      );
      return rows[0]?.reg !== null;
    };

    if (await tableExists('metric_categories', schema)) {
      return;
    }

    await queryInterface.createTable(
      { tableName: 'metric_categories', schema },
      {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        name: { type: Sequelize.STRING, allowNull: false },
        description: { type: Sequelize.TEXT, allowNull: true },
        status: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
        createdby: { type: Sequelize.STRING, allowNull: true },
        updatedby: { type: Sequelize.STRING, allowNull: true },
        createdAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.fn('NOW') },
        isDeleted: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      }
    );

    if (!(await tableExists('metrics', schema))) {
      return;
    }

    // Copy existing metric-type rows from masters.categories if category_type column exists
    const [columns] = await queryInterface.sequelize.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = '${mastersSchema}' AND table_name = 'categories' AND column_name = 'category_type'`
    );

    if (columns.length) {
      await queryInterface.sequelize.query(`
        INSERT INTO "${schema}"."metric_categories" (name, description, status, createdby, "createdAt", "updatedAt", "isDeleted")
        SELECT name, description, status, COALESCE(createdby, ''), "createdAt", "updatedAt", "isDeleted"
        FROM "${mastersSchema}"."categories"
        WHERE category_type = 'metric' AND "isDeleted" = 0
      `);
    }

    await queryInterface.removeConstraint('metrics', 'metrics_category_id_fkey').catch(() => {});

    await queryInterface.changeColumn(
      { tableName: 'metrics', schema },
      'category_id',
      {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: { tableName: 'metric_categories', schema }, key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      }
    );

    if (columns.length) {
      await queryInterface.sequelize.query(
        `DELETE FROM "${mastersSchema}"."categories" WHERE category_type = 'metric'`
      );
      await queryInterface.removeColumn(
        { tableName: 'categories', schema: mastersSchema },
        'category_type'
      );
      await queryInterface.changeColumn(
        { tableName: 'categories', schema: mastersSchema },
        'coe_id',
        { type: Sequelize.INTEGER, allowNull: false, unique: true }
      );
    }
  },

  async down(queryInterface) {
    // Intentionally minimal — restore manually if needed
  },
};
