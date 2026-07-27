/**
 * Seed daily entries + quarterly daily targets for ALL active locations
 * (optionally excluding Secunderabad which was seeded earlier).
 *
 * Usage:
 *   node scripts/seed-all-locations-tracker-data.js
 *   node scripts/seed-all-locations-tracker-data.js --include-secunderabad
 *   node scripts/seed-all-locations-tracker-data.js --clean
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

sequelize.options.logging = false;

const SEED_USER = 'tracker-all-locations-seed';
const START_DATE = '2025-01-01';
const BATCH_SIZE = 1000;
const TZ = 'Asia/Kolkata';
const SECUNDERABAD_ID = 5;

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

function randomTargetValue(metricName = '', metricId = 0) {
  const name = metricName.toLowerCase();
  if (name.includes('feedback')) return randomInt(15, 50);
  if (name.includes('cycle') || name.includes('procedure') || name.includes('iui') || name.includes('ivf')) {
    return randomInt(4, 20);
  }
  if (name.includes('delivery') || name.includes('edd') || name.includes('admission')) {
    return randomInt(8, 40);
  }
  if (name.includes('opd') || name.includes('bills') || name.includes('sale') || name.includes('pharmacy') || name.includes('vaccination')) {
    return randomInt(40, 150);
  }
  if (name.includes('breach') || name.includes('tat')) return randomInt(1, 10);
  return randomInt(10, 50 + (metricId % 25));
}

function quarterStart(d) {
  const month = d.month();
  return d.month(Math.floor(month / 3) * 3).date(1).startOf('day');
}

function quarterEnd(d) {
  return quarterStart(d).add(3, 'month').subtract(1, 'day').endOf('day');
}

function buildQuarterRanges(startDate, endDate) {
  const ranges = [];
  let cursor = dayjs.tz(startDate, 'YYYY-MM-DD', TZ);
  const end = dayjs.tz(endDate, 'YYYY-MM-DD', TZ);

  while (cursor.isBefore(end) || cursor.isSame(end, 'day')) {
    const from = cursor.format('YYYY-MM-DD');
    const qEnd = quarterEnd(cursor);
    const coversPastToday = qEnd.isAfter(end) || qEnd.isSame(end, 'day');
    const to = coversPastToday ? null : qEnd.format('YYYY-MM-DD');
    ranges.push({ effective_from: from, effective_to: to });
    if (coversPastToday) break;
    cursor = qEnd.add(1, 'day').startOf('day');
  }
  return ranges;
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

async function cleanAll() {
  await DailyEntry.destroy({ where: { createdby: SEED_USER }, force: true });
  await Target.destroy({ where: { createdby: SEED_USER }, force: true });
}

async function seedBranch({ branch, mappings, dates, ranges, endDate, now }) {
  const metricIds = mappings.map((m) => m.metric_id);

  // Soft-delete overlapping non-seed daily targets for this branch
  await Target.update(
    { isDeleted: 1, updatedby: SEED_USER },
    {
      where: {
        branch_id: branch.id,
        period_type: 'daily',
        isDeleted: 0,
        metric_id: { [Op.in]: metricIds },
        [Op.or]: [{ effective_to: null }, { effective_to: { [Op.gte]: START_DATE } }],
        createdby: { [Op.ne]: SEED_USER },
      },
    }
  );

  await Target.destroy({
    where: { createdby: SEED_USER, branch_id: branch.id },
    force: true,
  });

  const targetRows = [];
  for (const mapping of mappings) {
    for (const range of ranges) {
      targetRows.push({
        metric_id: mapping.metric_id,
        branch_id: branch.id,
        period_type: 'daily',
        target_value: randomTargetValue(mapping.metric.name, mapping.metric_id),
        effective_from: range.effective_from,
        effective_to: range.effective_to,
        status: 1,
        createdby: SEED_USER,
        updatedby: SEED_USER,
        isDeleted: 0,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  if (targetRows.length) await Target.bulkCreate(targetRows);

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
  }

  return {
    branchId: branch.id,
    branchName: branch.name,
    metrics: mappings.length,
    targetsInserted: targetRows.length,
    entriesInserted: insertedEntries,
    entriesSkipped: existingEntryKeys.size,
  };
}

async function seed({ includeSecunderabad = false } = {}) {
  const branchWhere = { isDeleted: 0, status: 1 };
  if (!includeSecunderabad) branchWhere.id = { [Op.ne]: SECUNDERABAD_ID };

  const branches = await Branch.findAll({
    where: branchWhere,
    attributes: ['id', 'name'],
    order: [['name', 'ASC']],
  });

  if (!branches.length) throw new Error('No active branches found');

  const endDate = dayjs().tz(TZ).format('YYYY-MM-DD');
  const dates = buildDates(START_DATE, endDate);
  const ranges = buildQuarterRanges(START_DATE, endDate);
  const now = new Date();

  const summaries = [];
  let totalEntries = 0;
  let totalTargets = 0;
  let skippedBranches = 0;

  for (let i = 0; i < branches.length; i += 1) {
    const branch = branches[i];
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
      skippedBranches += 1;
      console.log(`[${i + 1}/${branches.length}] Skip ${branch.name} (no metrics)`);
      continue;
    }

    process.stdout.write(`[${i + 1}/${branches.length}] ${branch.name} (${mappings.length} metrics)... `);
    const summary = await seedBranch({ branch, mappings, dates, ranges, endDate, now });
    summaries.push(summary);
    totalEntries += summary.entriesInserted;
    totalTargets += summary.targetsInserted;
    console.log(`targets=${summary.targetsInserted}, entries=${summary.entriesInserted}`);
  }

  return {
    startDate: START_DATE,
    endDate,
    days: dates.length,
    versionsPerMetric: ranges.length,
    branchesProcessed: summaries.length,
    branchesSkipped: skippedBranches,
    totalTargets,
    totalEntries,
    branches: summaries,
  };
}

async function main() {
  const cleanOnly = process.argv.includes('--clean');
  const includeSecunderabad = process.argv.includes('--include-secunderabad');

  try {
    if (cleanOnly) {
      await cleanAll();
      console.log(`Removed all data created by ${SEED_USER}.`);
      process.exit(0);
    }

    console.log(
      `Seeding tracker data for all locations${includeSecunderabad ? '' : ' (excluding Secunderabad)'} from ${START_DATE}...`
    );
    const summary = await seed({ includeSecunderabad });
    console.log('Done.');
    console.log(JSON.stringify({
      startDate: summary.startDate,
      endDate: summary.endDate,
      days: summary.days,
      versionsPerMetric: summary.versionsPerMetric,
      branchesProcessed: summary.branchesProcessed,
      branchesSkipped: summary.branchesSkipped,
      totalTargets: summary.totalTargets,
      totalEntries: summary.totalEntries,
    }, null, 2));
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

module.exports = { seed, cleanAll };
