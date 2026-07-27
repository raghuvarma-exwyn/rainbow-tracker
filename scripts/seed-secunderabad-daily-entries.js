/**
 * Seed daily metric entries for Secunderabad from 2025-01-01 through today.
 *
 * Usage:
 *   node scripts/seed-secunderabad-daily-entries.js
 *   node scripts/seed-secunderabad-daily-entries.js --clean
 */
require('dotenv').config();

const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');
dayjs.extend(utc);
dayjs.extend(timezone);

const {
  sequelize,
  branches: Branch,
  metrics: Metric,
  metric_branches: MetricBranch,
  targets: Target,
  daily_entries: DailyEntry,
} = require('../models');

const { Op } = require('sequelize');

const SEED_USER = 'secunderabad-seed';
const BRANCH_NAME = 'Secunderabad';
const START_DATE = '2025-01-01';
const BATCH_SIZE = 500;
const TZ = 'Asia/Kolkata';

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomActualValue(metricName = '', metricId = 0) {
  const name = metricName.toLowerCase();
  if (name.includes('feedback')) return randomInt(5, 45);
  if (name.includes('cycle') || name.includes('procedure') || name.includes('iui') || name.includes('ivf')) {
    return randomInt(0, 18);
  }
  if (name.includes('delivery') || name.includes('edd') || name.includes('admission')) {
    return randomInt(2, 35);
  }
  if (name.includes('opd') || name.includes('bills') || name.includes('sale') || name.includes('pharmacy') || name.includes('vaccination')) {
    return randomInt(15, 180);
  }
  if (name.includes('breach') || name.includes('tat')) return randomInt(0, 12);
  return randomInt(1, 40 + (metricId % 20));
}

function getBaseTarget(metricId, metricName = '') {
  const name = metricName.toLowerCase();
  if (name.includes('feedback')) return 20 + (metricId % 10);
  if (name.includes('cycle') || name.includes('procedure') || name.includes('iui') || name.includes('ivf')) {
    return 6 + (metricId % 8);
  }
  if (name.includes('delivery') || name.includes('edd') || name.includes('admission')) {
    return 12 + (metricId % 15);
  }
  if (name.includes('opd') || name.includes('bills') || name.includes('sale') || name.includes('pharmacy')) {
    return 60 + (metricId * 3) % 80;
  }
  if (name.includes('breach') || name.includes('tat')) return 3 + (metricId % 5);
  return 25 + (metricId * 4) % 60;
}

function buildDates(startDate, endDate) {
  const dates = [];
  let cursor = dayjs.tz(startDate, TZ);
  const end = dayjs.tz(endDate, TZ);
  while (cursor.isBefore(end) || cursor.isSame(end, 'day')) {
    dates.push(cursor.format('YYYY-MM-DD'));
    cursor = cursor.add(1, 'day');
  }
  return dates;
}

async function cleanSeedData(branchId) {
  await DailyEntry.destroy({
    where: { createdby: SEED_USER, branch_id: branchId },
    force: true,
  });
  await Target.destroy({
    where: { createdby: SEED_USER, branch_id: branchId },
    force: true,
  });
}

async function seed() {
  const branch = await Branch.findOne({
    where: {
      isDeleted: 0,
      status: 1,
      name: { [Op.iLike]: BRANCH_NAME },
    },
  });

  if (!branch) {
    throw new Error(`Branch "${BRANCH_NAME}" not found`);
  }

  const endDate = dayjs().tz(TZ).format('YYYY-MM-DD');
  const dates = buildDates(START_DATE, endDate);
  const now = new Date();

  const mappings = await MetricBranch.findAll({
    where: { branch_id: branch.id },
    include: [{
      model: Metric,
      as: 'metric',
      where: { isDeleted: 0, status: 1 },
      required: true,
    }],
  });

  if (!mappings.length) {
    throw new Error(`No metrics mapped to ${BRANCH_NAME}`);
  }

  // Ensure a daily target exists for each metric (open-ended from start date)
  const existingTargets = await Target.findAll({
    where: {
      branch_id: branch.id,
      period_type: 'daily',
      isDeleted: 0,
      status: 1,
    },
    attributes: ['metric_id'],
  });
  const existingTargetMetrics = new Set(existingTargets.map((t) => t.metric_id));

  const targetsToInsert = mappings
    .filter((m) => !existingTargetMetrics.has(m.metric_id))
    .map((m) => ({
      metric_id: m.metric_id,
      branch_id: branch.id,
      period_type: 'daily',
      target_value: getBaseTarget(m.metric_id, m.metric.name),
      effective_from: START_DATE,
      effective_to: null,
      status: 1,
      createdby: SEED_USER,
      updatedby: SEED_USER,
      isDeleted: 0,
      createdAt: now,
      updatedAt: now,
    }));

  if (targetsToInsert.length) {
    await Target.bulkCreate(targetsToInsert);
  }

  const existingEntries = await DailyEntry.findAll({
    where: {
      branch_id: branch.id,
      entry_date: { [Op.between]: [START_DATE, endDate] },
      isDeleted: 0,
    },
    attributes: ['entry_date', 'metric_id'],
  });
  const existingEntryKeys = new Set(
    existingEntries.map((e) => `${e.entry_date}_${e.metric_id}`)
  );

  const entryRows = [];
  for (const mapping of mappings) {
    for (const entryDate of dates) {
      const key = `${entryDate}_${mapping.metric_id}`;
      if (existingEntryKeys.has(key)) continue;

      entryRows.push({
        entry_date: entryDate,
        branch_id: branch.id,
        metric_id: mapping.metric_id,
        actual_value: randomActualValue(mapping.metric.name, mapping.metric_id),
        remarks: null,
        status: 1,
        createdby: SEED_USER,
        updatedby: SEED_USER,
        isDeleted: 0,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  let insertedEntries = 0;
  for (let i = 0; i < entryRows.length; i += BATCH_SIZE) {
    const batch = entryRows.slice(i, i + BATCH_SIZE);
    await DailyEntry.bulkCreate(batch);
    insertedEntries += batch.length;
    process.stdout.write(`\rInserted entries: ${insertedEntries}/${entryRows.length}`);
  }
  if (entryRows.length) process.stdout.write('\n');

  return {
    branchId: branch.id,
    branchName: branch.name,
    startDate: START_DATE,
    endDate,
    days: dates.length,
    metrics: mappings.length,
    targetsInserted: targetsToInsert.length,
    entriesInserted: insertedEntries,
    entriesSkipped: existingEntryKeys.size,
  };
}

async function main() {
  const cleanOnly = process.argv.includes('--clean');

  try {
    const branch = await Branch.findOne({
      where: { isDeleted: 0, name: { [Op.iLike]: BRANCH_NAME } },
    });
    if (!branch) throw new Error(`Branch "${BRANCH_NAME}" not found`);

    if (cleanOnly) {
      await cleanSeedData(branch.id);
      console.log(`Removed ${SEED_USER} data for ${BRANCH_NAME}.`);
      process.exit(0);
    }

    console.log(`Seeding daily entries for ${BRANCH_NAME} from ${START_DATE}...`);
    const summary = await seed();
    console.log('Done.');
    console.log(summary);
    process.exit(0);
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

if (require.main === module) {
  main();
}

module.exports = { seed, cleanSeedData };
