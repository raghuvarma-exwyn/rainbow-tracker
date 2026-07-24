/**
 * Seed daily targets + entries for the last N months (default 3).
 *
 * Usage:
 *   node scripts/seed-tracker-dummy-data.js
 *   SEED_MONTHS=3 SEED_BRANCH_LIMIT=5 node scripts/seed-tracker-dummy-data.js
 *   node scripts/seed-tracker-dummy-data.js --clean   # remove prior seed rows only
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

const SEED_USER = 'tracker-seed';
const MONTHS = Number(process.env.SEED_MONTHS || 3);
const BRANCH_LIMIT = Number(process.env.SEED_BRANCH_LIMIT || 0);
const BATCH_SIZE = 500;
const TZ = 'Asia/Kolkata';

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

function generateActualValue(target, dayIndex, totalDays, metricId) {
  const progress = dayIndex / Math.max(totalDays - 1, 1);
  const trend = 0.82 + progress * 0.28;
  const weekly = 0.08 * Math.sin((dayIndex / 7) * Math.PI * 2);
  const noise = (((metricId * 17 + dayIndex * 13) % 23) - 11) / 100;
  const value = target * (trend + weekly + noise);
  return parseFloat(Math.max(0, value).toFixed(2));
}

function buildDateRange(months) {
  const endDate = dayjs().tz(TZ).format('YYYY-MM-DD');
  const startDate = dayjs().tz(TZ).subtract(months, 'month').startOf('day').format('YYYY-MM-DD');
  const dates = [];
  let cursor = dayjs(startDate);
  const end = dayjs(endDate);

  while (cursor.isBefore(end) || cursor.isSame(end, 'day')) {
    dates.push(cursor.format('YYYY-MM-DD'));
    cursor = cursor.add(1, 'day');
  }

  return { startDate, endDate, dates };
}

async function cleanSeedData() {
  await DailyEntry.destroy({ where: { createdby: SEED_USER }, force: true });
  await Target.destroy({ where: { createdby: SEED_USER }, force: true });
}

async function seedTrackerDummyData(options = {}) {
  const months = options.months || MONTHS;
  const branchLimit = options.branchLimit ?? BRANCH_LIMIT;
  const { startDate, endDate, dates } = buildDateRange(months);
  const totalDays = dates.length;
  const now = new Date();

  const branchWhere = { isDeleted: 0, status: 1 };
  const branchQuery = {
    where: branchWhere,
    attributes: ['id', 'name'],
    order: [['id', 'ASC']],
  };
  if (branchLimit > 0) branchQuery.limit = branchLimit;

  const activeBranches = await Branch.findAll(branchQuery);
  if (!activeBranches.length) {
    throw new Error('No active branches found to seed');
  }

  const branchIds = activeBranches.map((b) => b.id);

  const mappings = await MetricBranch.findAll({
    where: { branch_id: branchIds },
    include: [{
      model: Metric,
      as: 'metric',
      where: { isDeleted: 0, status: 1 },
      required: true,
    }],
  });

  if (!mappings.length) {
    throw new Error('No metric-branch mappings found to seed');
  }

  const targetRows = [];
  const targetKeySet = new Set();

  for (const mapping of mappings) {
    const key = `${mapping.branch_id}_${mapping.metric_id}`;
    if (targetKeySet.has(key)) continue;
    targetKeySet.add(key);

    targetRows.push({
      metric_id: mapping.metric_id,
      branch_id: mapping.branch_id,
      period_type: 'daily',
      target_value: getBaseTarget(mapping.metric_id, mapping.metric.name),
      effective_from: startDate,
      effective_to: null,
      status: 1,
      createdby: SEED_USER,
      updatedby: SEED_USER,
      isDeleted: 0,
      createdAt: now,
      updatedAt: now,
    });
  }

  const existingTargets = await Target.findAll({
    where: {
      branch_id: branchIds,
      period_type: 'daily',
      isDeleted: 0,
      status: 1,
    },
    attributes: ['branch_id', 'metric_id'],
  });
  const existingTargetKeys = new Set(
    existingTargets.map((t) => `${t.branch_id}_${t.metric_id}`)
  );

  const targetsToInsert = targetRows.filter(
    (row) => !existingTargetKeys.has(`${row.branch_id}_${row.metric_id}`)
  );

  if (targetsToInsert.length) {
    await Target.bulkCreate(targetsToInsert);
  }

  const targetLookup = new Map();
  for (const row of targetRows) {
    targetLookup.set(`${row.branch_id}_${row.metric_id}`, parseFloat(row.target_value));
  }
  for (const row of existingTargets) {
    const key = `${row.branch_id}_${row.metric_id}`;
    if (!targetLookup.has(key)) {
      const dbTarget = await Target.findOne({
        where: {
          branch_id: row.branch_id,
          metric_id: row.metric_id,
          period_type: 'daily',
          isDeleted: 0,
          status: 1,
        },
        order: [['effective_from', 'DESC']],
      });
      if (dbTarget) targetLookup.set(key, parseFloat(dbTarget.target_value));
    }
  }

  const existingEntries = await DailyEntry.findAll({
    where: {
      branch_id: branchIds,
      entry_date: { [sequelize.Sequelize.Op.between]: [startDate, endDate] },
      isDeleted: 0,
    },
    attributes: ['entry_date', 'branch_id', 'metric_id'],
  });
  const existingEntryKeys = new Set(
    existingEntries.map((e) => `${e.entry_date}_${e.branch_id}_${e.metric_id}`)
  );

  const entryRows = [];

  mappings.forEach((mapping) => {
    const lookupKey = `${mapping.branch_id}_${mapping.metric_id}`;
    const target = targetLookup.get(lookupKey) || getBaseTarget(mapping.metric_id, mapping.metric.name);

    dates.forEach((entryDate, dayIndex) => {
      const entryKey = `${entryDate}_${mapping.branch_id}_${mapping.metric_id}`;
      if (existingEntryKeys.has(entryKey)) return;

      entryRows.push({
        entry_date: entryDate,
        branch_id: mapping.branch_id,
        metric_id: mapping.metric_id,
        actual_value: generateActualValue(target, dayIndex, totalDays, mapping.metric_id),
        remarks: null,
        status: 1,
        createdby: SEED_USER,
        updatedby: SEED_USER,
        isDeleted: 0,
        createdAt: now,
        updatedAt: now,
      });
    });
  });

  let insertedEntries = 0;
  for (let i = 0; i < entryRows.length; i += BATCH_SIZE) {
    const batch = entryRows.slice(i, i + BATCH_SIZE);
    await DailyEntry.bulkCreate(batch);
    insertedEntries += batch.length;
    process.stdout.write(`\rInserted entries: ${insertedEntries}/${entryRows.length}`);
  }
  if (entryRows.length) process.stdout.write('\n');

  return {
    months,
    startDate,
    endDate,
    branches: activeBranches.length,
    mappings: mappings.length,
    targetsInserted: targetsToInsert.length,
    entriesInserted: insertedEntries,
    entriesSkipped: existingEntryKeys.size,
  };
}

async function main() {
  const cleanOnly = process.argv.includes('--clean');

  try {
    if (cleanOnly) {
      await cleanSeedData();
      console.log('Removed tracker seed data (createdby = tracker-seed).');
      process.exit(0);
    }

    console.log(`Seeding tracker dummy data for last ${MONTHS} month(s)...`);
    const summary = await seedTrackerDummyData();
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

module.exports = { seedTrackerDummyData, cleanSeedData };
