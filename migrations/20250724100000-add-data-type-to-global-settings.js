"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("globalSettings", "data_type", {
      type: Sequelize.STRING(32),
      allowNull: false,
      defaultValue: "text",
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("globalSettings", "data_type");
  },
};
