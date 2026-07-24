const { sequelize } = require("../models/index");
const GlobalSettings = require('../models').globalSettings;

exports.getGlobalValue = async () => {
  const response = await GlobalSettings.findAll({
    attributes: ['key', 'value'],
    order: [['key', 'ASC']],
  });
  return response;
};
exports.addGlobalValue = async (payload) => {
  try {
    const existing = await GlobalSettings.findOne({ where: { key: payload.key } });

    if (existing) {
      throw new Error("Global setting with this key already exists");
    }

    const newSetting = await GlobalSettings.create({
      key: payload.key,
      value: payload.value,
      description: payload.description || '',
      createdby: payload.createdby,
      updatedby: payload.updatedby || payload.createdby
    });

    return newSetting;
  } catch (error) {
    console.error("Error creating global setting:", error.message);
    throw error;
  }
};