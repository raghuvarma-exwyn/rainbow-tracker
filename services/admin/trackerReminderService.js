const {
  users: User,
  branches: Branch,
  metrics: Metric,
  metric_branches: MetricBranch,
  daily_entries: DailyEntry,
} = require('../../models');
const { Op } = require('sequelize');
const { todayInTz } = require('../../utils/performanceTracker.helper');
const {
  normalizeMobile,
  sendTodayDataReminderSMS,
} = require('../smsService');
const sendMail = require('../../utils/mail');
const { generateTrackerReminderEmail } = require('../../utils/utils');

function displayName(user) {
  return [user.first_name, user.middle_name, user.last_name]
    .filter(Boolean)
    .join(' ')
    .trim() || 'user';
}

function normalizeEmail(email) {
  const value = String(email || '').trim().toLowerCase();
  if (!value || !value.includes('@')) return null;
  return value;
}

/**
 * Branch fill stats for a given date:
 * filled metrics / total mapped active metrics.
 */
async function getBranchFillStats(branchId, entryDate) {
  const mappings = await MetricBranch.findAll({
    where: { branch_id: branchId },
    include: [{
      model: Metric,
      as: 'metric',
      where: { isDeleted: 0, status: 1 },
      required: true,
      attributes: ['id'],
    }],
    attributes: ['metric_id'],
  });

  const total = mappings.length;
  if (!total) {
    return {
      total: 0,
      filled: 0,
      pending: 0,
      fillPercentage: 100,
      metricIds: [],
      filledMetricIds: [],
    };
  }

  const metricIds = mappings.map((m) => m.metric_id);
  const filledEntries = await DailyEntry.findAll({
    where: {
      entry_date: entryDate,
      branch_id: branchId,
      metric_id: { [Op.in]: metricIds },
      isDeleted: 0,
    },
    attributes: ['metric_id'],
  });
  const filledMetricIds = [...new Set(filledEntries.map((e) => e.metric_id))];
  const filled = filledMetricIds.length;
  const pending = total - filled;
  const fillPercentage = parseFloat(((filled / total) * 100).toFixed(2));

  return { total, filled, pending, fillPercentage, metricIds, filledMetricIds };
}

/**
 * Restrict branch fill stats to the metrics assigned to a user.
 */
function mapFillStatsForUser(branchStats, userMetricIds) {
  const assignedIds = Array.isArray(userMetricIds)
    ? userMetricIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
    : [];

  if (!assignedIds.length) {
    return { total: 0, filled: 0, pending: 0, fillPercentage: 100 };
  }

  const assignedSet = new Set(assignedIds);
  const relevantMetricIds = (branchStats.metricIds || []).filter((id) => assignedSet.has(id));
  const total = relevantMetricIds.length;
  if (!total) {
    return { total: 0, filled: 0, pending: 0, fillPercentage: 100 };
  }

  const filledSet = new Set(branchStats.filledMetricIds || []);
  const filled = relevantMetricIds.filter((id) => filledSet.has(id)).length;
  const pending = total - filled;
  const fillPercentage = parseFloat(((filled / total) * 100).toFixed(2));

  return { total, filled, pending, fillPercentage };
}

function summaryStats(stats) {
  return {
    total: stats.total,
    filled: stats.filled,
    pending: stats.pending,
    fillPercentage: stats.fillPercentage,
  };
}

/**
 * For each branch, if today's fill percentage is not 100%,
 * SMS + email assigned users for that branch.
 *
 * @param {object} options
 * @param {number} [options.branchId]
 * @param {string} [options.date] YYYY-MM-DD (defaults to today IST)
 * @param {boolean} [options.dryRun=false] if true, do not send SMS/email
 */
exports.sendTodayDataReminders = async (options = {}) => {
  const entryDate = options.date || todayInTz();
  const dryRun = Boolean(options.dryRun);
  const branchIdFilter = options.branchId ? Number(options.branchId) : null;
  const loginUrl = process.env.BASE_URL
    ? `${process.env.BASE_URL.replace(/\/$/, '')}/admin/login`
    : null;

  const branchWhere = { isDeleted: 0, status: 1 };
  if (branchIdFilter) branchWhere.id = branchIdFilter;

  const branches = await Branch.findAll({
    where: branchWhere,
    attributes: ['id', 'name'],
    order: [['name', 'ASC']],
  });

  const summary = {
    date: entryDate,
    dryRun,
    branchesChecked: branches.length,
    branchesIncomplete: 0,
    remindersQueued: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
    smsSent: 0,
    smsFailed: 0,
    emailSent: 0,
    emailFailed: 0,
    details: [],
  };

  for (const branch of branches) {
    const stats = await getBranchFillStats(branch.id, entryDate);

    if (stats.total === 0) {
      summary.skipped += 1;
      summary.details.push({
        branchId: branch.id,
        branchName: branch.name,
        status: 'skipped',
        reason: 'no_metrics',
        fillPercentage: 100,
      });
      continue;
    }

    if (stats.fillPercentage >= 100) {
      summary.skipped += 1;
      summary.details.push({
        branchId: branch.id,
        branchName: branch.name,
        status: 'skipped',
        reason: 'complete',
        ...summaryStats(stats),
      });
      continue;
    }

    summary.branchesIncomplete += 1;

    const users = await User.findAll({
      where: {
        isDeleted: 0,
        status: 1,
        [Op.or]: [
          { mobile_no: { [Op.ne]: null } },
          { email_id: { [Op.ne]: null } },
        ],
      },
      attributes: ['id', 'first_name', 'middle_name', 'last_name', 'mobile_no', 'email_id'],
      include: [
        {
          model: Branch,
          as: 'branches',
          attributes: ['id'],
          through: { attributes: [] },
          where: { id: branch.id },
          required: true,
        },
        {
          model: Metric,
          as: 'metrics',
          attributes: ['id'],
          through: { attributes: [] },
          where: { isDeleted: 0, status: 1 },
          required: false,
        },
      ],
    });

    const recipients = [];
    const seenKeys = new Set();

    for (const user of users) {
      const mobile = normalizeMobile(user.mobile_no);
      const email = normalizeEmail(user.email_id);
      if (!mobile && !email) continue;

      const key = `${user.id}|${mobile || ''}|${email || ''}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      const userMetricIds = (user.metrics || []).map((m) => m.id);
      const userStats = mapFillStatsForUser(stats, userMetricIds);

      // Only remind users who have assigned metrics pending for this branch
      if (userStats.total === 0 || userStats.fillPercentage >= 100) continue;

      recipients.push({
        userId: user.id,
        name: displayName(user),
        mobile,
        email,
        stats: userStats,
      });
    }

    if (!recipients.length) {
      summary.skipped += 1;
      summary.details.push({
        branchId: branch.id,
        branchName: branch.name,
        status: 'skipped',
        reason: 'no_user_recipients',
        ...summaryStats(stats),
      });
      continue;
    }

    for (const recipient of recipients) {
      const userStats = recipient.stats;
      summary.remindersQueued += 1;
      const detail = {
        userId: recipient.userId,
        name: recipient.name,
        mobile: recipient.mobile,
        email: recipient.email,
        branchId: branch.id,
        branchName: branch.name,
        ...userStats,
      };

      if (dryRun) {
        summary.details.push({ ...detail, status: 'dry_run' });
        continue;
      }

      const channels = { sms: null, email: null };
      let anySent = false;
      let anyAttempted = false;

      if (recipient.mobile) {
        anyAttempted = true;
        try {
          // await sendTodayDataReminderSMS(recipient.mobile, {
          //   name: recipient.name,
          //   date: entryDate,
          //   pendingCount: userStats.pending,
          //   fillPercentage: userStats.fillPercentage,
          //   branchName: branch.name,
          // });
          // channels.sms = 'sent';
          // summary.smsSent += 1;
          // anySent = true;
        } catch (err) {
          channels.sms = 'failed';
          summary.smsFailed += 1;
          channels.smsError = err.message;
        }
      }

      if (recipient.email) {
        anyAttempted = true;
        try {
          const html = await generateTrackerReminderEmail({
            name: recipient.name,
            date: entryDate,
            branchName: branch.name,
            filled: userStats.filled,
            total: userStats.total,
            pendingCount: userStats.pending,
            fillPercentage: userStats.fillPercentage,
            login_url: loginUrl,
          });
          await sendMail(
            recipient.email,
            `Reminder: Fill Daily Performance Tracker (${entryDate})`,
            html,
            ['sujith.s@rainbowhospitals.in']
          );
          channels.email = 'sent';
          summary.emailSent += 1;
          anySent = true;
        } catch (err) {
          channels.email = 'failed';
          summary.emailFailed += 1;
          channels.emailError = err.message;
        }
      }

      if (anySent) {
        summary.sent += 1;
        summary.details.push({ ...detail, status: 'sent', channels });
      } else if (anyAttempted) {
        summary.failed += 1;
        summary.details.push({
          ...detail,
          status: 'failed',
          reason: channels.smsError || channels.emailError || 'send_failed',
          channels,
        });
      } else {
        summary.failed += 1;
        summary.details.push({
          ...detail,
          status: 'failed',
          reason: 'no_valid_channel',
          channels,
        });
      }
    }
  }

  return summary;
};

exports.getBranchFillStats = getBranchFillStats;
exports.mapFillStatsForUser = mapFillStatsForUser;
