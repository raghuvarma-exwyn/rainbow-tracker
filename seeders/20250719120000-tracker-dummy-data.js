'use strict';

require('dotenv').config();
const { seedTrackerDummyData, cleanSeedData } = require('../scripts/seed-tracker-dummy-data');

module.exports = {
  async up() {
    await seedTrackerDummyData({ months: Number(process.env.SEED_MONTHS || 3) });
  },

  async down() {
    await cleanSeedData();
  },
};
