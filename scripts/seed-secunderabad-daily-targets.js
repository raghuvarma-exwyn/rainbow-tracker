/**
 * Insert multiple daily targets (quarterly versions) for all Secunderabad metrics.
 *
 * Usage:
 *   node scripts/seed-secunderabad-daily-targets.js
 *   node scripts/seed-secunderabad-daily-targets.js --clean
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
} = require('../models');
const { Op } = require('sequelize');

const SEED_USER = 'secunderabad-target-seed';
const BRANCH_NAME = 'Secunderabad';
const START_DATE = '2025-01-01';
const TZ = 'Asia/Kolkata';

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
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

/** Quarter start month: 0, 3, 6, 9 */
function quarterStart(d) {
  const month = d.month();
  return d.month(Math.floor(month / 3) * 3).date(1).startOf('day');
}

function quarterEnd(d) {
  return quarterStart(d).add(3, 'month').subtract(1, 'day').endOf('day');
}

/** Build non-overlapping quarterly ranges from START_DATE through today (last open-ended). */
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

async function clean(branchId) {
  await Target.destroy({
    where: { createdby: SEED_USER, branch_id: branchId },
    force: true,
  });
}

async function seed() {
  const branch = await Branch.findOne({
    where: { isDeleted: 0, status: 1, name: { [Op.iLike]: BRANCH_NAME } },
  });
  if (!branch) throw new Error(`Branch "${BRANCH_NAME}" not found`);

  const mappings = await MetricBranch.findAll({
    where: { branch_id: branch.id },
    include: [{
      model: Metric,
      as: 'metric',
      where: { isDeleted: 0, status: 1 },
      required: true,
    }],
  });
  if (!mappings.length) throw new Error(`No metrics mapped to ${BRANCH_NAME}`);

  const today = dayjs().tz(TZ).format('YYYY-MM-DD');
  const ranges = buildQuarterRanges(START_DATE, today);
  const now = new Date();

  // Soft-delete overlapping existing daily targets so seeded ranges stay authoritative
  await Target.update(
    { isDeleted: 1, updatedby: SEED_USER },
    {
      where: {
        branch_id: branch.id,
        period_type: 'daily',
        isDeleted: 0,
        metric_id: { [Op.in]: mappings.map((m) => m.metric_id) },
        [Op.or]: [{ effective_to: null }, { effective_to: { [Op.gte]: START_DATE } }],
        createdby: { [Op.ne]: SEED_USER },
      },
    }
  );

  // Remove prior runs of this seed
  await clean(branch.id);

  const rows = [];
  for (const mapping of mappings) {
    for (const range of ranges) {
      rows.push({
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

  await Target.bulkCreate(rows);

  return {
    branchId: branch.id,
    branchName: branch.name,
    metrics: mappings.length,
    versionsPerMetric: ranges.length,
    ranges,
    targetsInserted: rows.length,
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
      await clean(branch.id);
      console.log(`Removed ${SEED_USER} targets for ${BRANCH_NAME}.`);
      process.exit(0);
    }

    console.log(`Inserting multiple daily targets for ${BRANCH_NAME}...`);
    const summary = await seed();
    console.log('Done.');
    console.log(JSON.stringify(summary, null, 2));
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

module.exports = { seed, clean };
