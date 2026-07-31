const {
  daily_entries: DailyEntry,
  daily_entry_due_dates: DailyEntryDueDate,
  daily_entry_logs: DailyEntryLog,
  metrics: Metric,
  branches: Branch,
  metric_categories: MetricCategory,
  metric_branches: MetricBranch,
  sequelize,
} = require('../../models');
const { Op } = require('sequelize');
const targetService = require('./targetService');
const { evaluatePerformance, dayjs, TZ, todayInTz, nowInTz } = require('../../utils/performanceTracker.helper');
const { paginationMeta } = require('../../utils/trackerResponse.helper');

const dueDateInclude = {
  model: DailyEntryDueDate,
  as: 'dueDates',
  attributes: ['id', 'due_date'],
  separate: true,
  order: [['due_date', 'ASC'], ['id', 'ASC']],
};

const AUTO_EDD_DUE_REMARK = 'Auto: EDD Due count';

function isEddDueMetricName(name) {
  return String(name || '').trim().toLowerCase() === 'edd due';
}

function normalizeDueDates(dueDates) {
  if (!Array.isArray(dueDates)) return [];
  return dueDates
    .map((d) => (typeof d === 'string' ? d.trim() : d?.due_date || d))
    .filter(Boolean);
}

function dueDatesEqual(a, b) {
  const left = normalizeDueDates(a).slice().sort();
  const right = normalizeDueDates(b).slice().sort();
  if (left.length !== right.length) return false;
  return left.every((d, i) => d === right[i]);
}

function valuesEqual(a, b) {
  if (a === null || a === undefined) return b === null || b === undefined;
  if (b === null || b === undefined) return false;
  return Number(a) === Number(b);
}

function remarksEqual(a, b) {
  return String(a || '') === String(b || '');
}

async function writeEntryLog(
  {
    daily_entry_id,
    branch_id,
    metric_id,
    entry_date,
    action,
    old_actual_value = null,
    new_actual_value = null,
    old_remarks = null,
    new_remarks = null,
    old_due_dates = null,
    new_due_dates = null,
    changed_by = null,
  },
  transaction
) {
  await DailyEntryLog.create(
    {
      daily_entry_id: daily_entry_id || null,
      branch_id,
      metric_id,
      entry_date,
      action,
      old_actual_value,
      new_actual_value,
      old_remarks,
      new_remarks,
      old_due_dates: old_due_dates ? normalizeDueDates(old_due_dates) : null,
      new_due_dates: new_due_dates ? normalizeDueDates(new_due_dates) : null,
      changed_by,
    },
    { transaction }
  );
}

function serializeEntry(entry) {
  if (!entry) return null;
  const json = typeof entry.toJSON === 'function' ? entry.toJSON() : { ...entry };
  const dueDates = json.dueDates || json.due_dates || [];
  json.due_dates = dueDates.map((d) => (typeof d === 'string' ? d : d.due_date)).filter(Boolean);
  json.is_auto_edd_due =
    Boolean(json.remarks && String(json.remarks).startsWith('Auto: EDD Due')) ||
    (json.due_dates.length === 0 &&
      json.remarks === AUTO_EDD_DUE_REMARK);
  delete json.dueDates;
  return json;
}

async function syncDueDates(entryId, dueDates, transaction) {
  await DailyEntryDueDate.destroy({
    where: { daily_entry_id: entryId },
    transaction,
  });

  const dates = normalizeDueDates(dueDates);
  if (!dates.length) return;

  await DailyEntryDueDate.bulkCreate(
    dates.map((due_date) => ({
      daily_entry_id: entryId,
      due_date,
    })),
    { transaction }
  );
}

async function countDueDatesOnDate(branchId, metricId, dueDate, transaction) {
  const count = await DailyEntryDueDate.count({
    include: [
      {
        model: DailyEntry,
        as: 'entry',
        attributes: [],
        where: {
          branch_id: branchId,
          metric_id: metricId,
          isDeleted: 0,
        },
        required: true,
      },
    ],
    where: { due_date: dueDate },
    transaction,
  });
  return Number(count) || 0;
}

/**
 * Resolve the separate "EDD Due" metric that should receive auto count entries
 * when leads are captured on an EDD Lead (allow_future_date) metric.
 */
async function resolveEddDueMetric(leadMetric, branchId, transaction) {
  const candidates = await Metric.findAll({
    where: {
      isDeleted: 0,
      status: 1,
      name: { [Op.iLike]: 'EDD Due' },
    },
    transaction,
  });

  if (!candidates.length) return null;

  const preferred =
    candidates.find((m) => m.category_id === leadMetric.category_id) ||
    candidates[0];

  // Never write auto counts back onto the lead metric itself.
  if (preferred.id === leadMetric.id) return null;

  const mapping = await MetricBranch.findOne({
    where: { metric_id: preferred.id, branch_id: branchId },
    transaction,
  });
  if (!mapping) {
    await MetricBranch.create(
      { metric_id: preferred.id, branch_id: branchId },
      { transaction }
    );
  }

  return preferred;
}

/**
 * Auto-insert / refresh separate EDD Due metric rows:
 * for each expected due date, actual_value = count of leads due that day
 * (sourced from the EDD Lead metric's due_dates).
 */
async function syncEddDueActuals({
  branchId,
  metricId,
  dates,
  createdby,
  transaction,
}) {
  const leadMetric = await Metric.findOne({
    where: { id: metricId, isDeleted: 0 },
    transaction,
  });
  if (!leadMetric?.allow_future_date) return { targetMetricId: null, synced: [] };

  const dueMetric = await resolveEddDueMetric(leadMetric, branchId, transaction);
  if (!dueMetric) {
    const err = new Error(
      'EDD Due metric not found. Create a metric named "EDD Due" so lead due dates can auto-create daily counts.'
    );
    err.statusCode = 400;
    throw err;
  }

  const uniqueDates = [...new Set((dates || []).filter(Boolean))];
  const synced = [];

  for (const dueDate of uniqueDates) {
    // Count comes from EDD Lead due_dates
    const count = await countDueDatesOnDate(
      branchId,
      leadMetric.id,
      dueDate,
      transaction
    );

    // Write onto the separate EDD Due metric
    const existing = await DailyEntry.findOne({
      where: {
        branch_id: branchId,
        metric_id: dueMetric.id,
        entry_date: dueDate,
        isDeleted: 0,
      },
      include: [dueDateInclude],
      transaction,
    });

    // Do not overwrite a manually entered EDD Due row that has its own lead dues
    const hasOwnLeadDues = existing ? (existing.dueDates || []).length > 0 : false;
    if (hasOwnLeadDues) {
      continue;
    }

    if (count <= 0) {
      if (
        existing &&
        (!existing.remarks ||
          String(existing.remarks).startsWith('Auto: EDD Due'))
      ) {
        await existing.update(
          { isDeleted: 1, updatedby: createdby },
          { transaction }
        );
      }
      continue;
    }

    if (existing) {
      await existing.update(
        {
          actual_value: count,
          remarks: AUTO_EDD_DUE_REMARK,
          updatedby: createdby,
        },
        { transaction }
      );
      synced.push({ date: dueDate, count, entryId: existing.id, action: 'updated' });
    } else {
      const created = await DailyEntry.create(
        {
          entry_date: dueDate,
          branch_id: branchId,
          metric_id: dueMetric.id,
          actual_value: count,
          remarks: AUTO_EDD_DUE_REMARK,
          createdby,
        },
        { transaction }
      );
      synced.push({ date: dueDate, count, entryId: created.id, action: 'created' });
    }
  }

  return { targetMetricId: dueMetric.id, synced };
}

async function collectEntryDueDates(entryId, transaction) {
  const rows = await DailyEntryDueDate.findAll({
    where: { daily_entry_id: entryId },
    attributes: ['due_date'],
    transaction,
  });
  return rows.map((r) => r.due_date);
}

async function validateEntryPayload({
  metric_id,
  branch_id,
  actual_value,
  remarks,
  entry_date,
  due_dates,
}, options = {}) {
  const today = todayInTz();
  const isUpdate = Boolean(options.isUpdate);
  const isAutoEddDue = Boolean(options.isAutoEddDue);

  const metric = await Metric.findOne({
    where: { id: metric_id, isDeleted: 0, status: 1 },
    include: [{ model: Branch, as: 'branches', where: { id: branch_id, isDeleted: 0 }, required: true }],
  });

  if (!metric) {
    const err = new Error('Metric not found or not mapped to this branch');
    err.statusCode = 400;
    throw err;
  }

  // EDD Due is auto-filled from EDD Lead expected due dates — never manual entry.
  if (isEddDueMetricName(metric.name) && !isAutoEddDue) {
    const err = new Error(
      'EDD Due cannot be filled in Daily Entry. It is auto-updated from EDD Lead expected due dates.'
    );
    err.statusCode = 400;
    throw err;
  }

  if (entry_date && !isUpdate) {
    if (entry_date < today) {
      const err = new Error('Daily entries cannot be added for past dates');
      err.statusCode = 400;
      throw err;
    }
    // Lead capture must be today. Auto EDD Due count rows may use the expected due date (incl. future).
    if (entry_date > today && !isAutoEddDue) {
      const err = new Error('Lead / entry date must be today. Capture EDD Due (expected due date) in due_dates');
      err.statusCode = 400;
      throw err;
    }
  }

  if (metric.remarks_mandatory && !remarks?.trim() && !isAutoEddDue) {
    const err = new Error(`Remarks are mandatory for metric "${metric.name}"`);
    err.statusCode = 400;
    throw err;
  }

  if (actual_value === undefined || actual_value === null || Number.isNaN(parseFloat(actual_value))) {
    const err = new Error('Valid actual_value is required');
    err.statusCode = 400;
    throw err;
  }

  const count = Math.round(Number(actual_value));
  const dates = normalizeDueDates(due_dates);

  if (metric.allow_future_date) {
    if (isAutoEddDue) {
      if (dates.length > 0) {
        const err = new Error('Auto EDD Due count rows cannot include due_dates');
        err.statusCode = 400;
        throw err;
      }
    } else if (count > 0) {
      if (dates.length !== count) {
        const err = new Error(
          `Provide exactly ${count} EDD Due date(s) for "${metric.name}" (one expected due date per lead)`
        );
        err.statusCode = 400;
        throw err;
      }
      const minDueDate = entry_date || today;
      for (const dueDate of dates) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dueDate))) {
          const err = new Error(`Invalid EDD Due "${dueDate}" for "${metric.name}"`);
          err.statusCode = 400;
          throw err;
        }
        if (dueDate < minDueDate) {
          const err = new Error(
            `EDD Due must be on or after the lead date (${minDueDate}) for "${metric.name}"`
          );
          err.statusCode = 400;
          throw err;
        }
      }
    } else if (dates.length > 0) {
      const err = new Error(`Clear EDD Due dates when actual value is 0 for "${metric.name}"`);
      err.statusCode = 400;
      throw err;
    }
  } else if (dates.length > 0) {
    const err = new Error(`EDD Due dates are only allowed for EDD metrics ("${metric.name}")`);
    err.statusCode = 400;
    throw err;
  }

  return metric;
}

exports.createEntry = async (payload) => {
  const { due_dates, ...entryPayload } = payload;
  const metric = await validateEntryPayload(payload);

  const existing = await DailyEntry.findOne({
    where: {
      entry_date: entryPayload.entry_date,
      branch_id: entryPayload.branch_id,
      metric_id: entryPayload.metric_id,
      isDeleted: 0,
    },
  });

  if (existing) {
    const err = new Error('Entry already exists for this date, branch, and metric');
    err.statusCode = 409;
    throw err;
  }

  const t = await sequelize.transaction();
  try {
    const created = await DailyEntry.create(entryPayload, { transaction: t });
    await syncDueDates(created.id, due_dates, t);
    await writeEntryLog(
      {
        daily_entry_id: created.id,
        branch_id: entryPayload.branch_id,
        metric_id: entryPayload.metric_id,
        entry_date: entryPayload.entry_date,
        action: 'create',
        new_actual_value: entryPayload.actual_value,
        new_remarks: entryPayload.remarks || null,
        new_due_dates: due_dates,
        changed_by: entryPayload.createdby,
      },
      t
    );

    if (metric.allow_future_date) {
      await syncEddDueActuals({
        branchId: entryPayload.branch_id,
        metricId: entryPayload.metric_id,
        dates: normalizeDueDates(due_dates),
        createdby: entryPayload.createdby,
        transaction: t,
      });
    }

    await t.commit();
    return serializeEntry(
      await DailyEntry.findOne({
        where: { id: created.id },
        include: [dueDateInclude],
      })
    );
  } catch (err) {
    await t.rollback();
    throw err;
  }
};

exports.createBulkEntries = async ({ entry_date, branch_id, entries, createdby }) => {
  const today = todayInTz();
  if (entry_date < today) {
    const err = new Error('Daily entries cannot be added for past dates');
    err.statusCode = 400;
    throw err;
  }
  if (entry_date > today) {
    const err = new Error('Lead / entry date must be today. Capture EDD Due (expected due date) in due_dates');
    err.statusCode = 400;
    throw err;
  }

  const t = await sequelize.transaction();
  const results = { created: [], updated: [], errors: [], eddDueSynced: [] };
  const eddSyncKeys = new Map(); // metricId -> Set of due dates to refresh

  try {
    for (const item of entries) {
      try {
        const payload = {
          entry_date,
          branch_id,
          metric_id: item.metric_id,
          actual_value: item.actual_value,
          remarks: item.remarks || null,
          due_dates: item.due_dates,
          createdby,
        };
        const metric = await validateEntryPayload(payload);

        const existing = await DailyEntry.findOne({
          where: { entry_date, branch_id, metric_id: item.metric_id, isDeleted: 0 },
          transaction: t,
        });

        const previousDates = existing
          ? await collectEntryDueDates(existing.id, t)
          : [];
        const nextDates = normalizeDueDates(item.due_dates);

        if (existing) {
          const oldActual = existing.actual_value;
          const oldRemarks = existing.remarks;
          const changed =
            !valuesEqual(oldActual, item.actual_value) ||
            !remarksEqual(oldRemarks, item.remarks || null) ||
            !dueDatesEqual(previousDates, nextDates);

          await existing.update(
            {
              actual_value: item.actual_value,
              remarks: item.remarks || null,
              updatedby: createdby,
            },
            { transaction: t }
          );
          await syncDueDates(existing.id, item.due_dates, t);
          if (changed) {
            await writeEntryLog(
              {
                daily_entry_id: existing.id,
                branch_id,
                metric_id: item.metric_id,
                entry_date,
                action: 'update',
                old_actual_value: oldActual,
                new_actual_value: item.actual_value,
                old_remarks: oldRemarks,
                new_remarks: item.remarks || null,
                old_due_dates: previousDates,
                new_due_dates: nextDates,
                changed_by: createdby,
              },
              t
            );
          }
          results.updated.push(existing.id);
        } else {
          const created = await DailyEntry.create(
            {
              entry_date,
              branch_id,
              metric_id: item.metric_id,
              actual_value: item.actual_value,
              remarks: item.remarks || null,
              createdby,
            },
            { transaction: t }
          );
          await syncDueDates(created.id, item.due_dates, t);
          await writeEntryLog(
            {
              daily_entry_id: created.id,
              branch_id,
              metric_id: item.metric_id,
              entry_date,
              action: 'create',
              new_actual_value: item.actual_value,
              new_remarks: item.remarks || null,
              new_due_dates: nextDates,
              changed_by: createdby,
            },
            t
          );
          results.created.push(created.id);
        }

        if (metric.allow_future_date) {
          const dates = new Set([
            ...(eddSyncKeys.get(item.metric_id) || []),
            ...previousDates,
            ...nextDates,
          ]);
          eddSyncKeys.set(item.metric_id, dates);
        }
      } catch (err) {
        results.errors.push({ metric_id: item.metric_id, message: err.message });
      }
    }

    for (const [metricId, dates] of eddSyncKeys.entries()) {
      try {
        const syncResult = await syncEddDueActuals({
          branchId: branch_id,
          metricId,
          dates: [...dates],
          createdby,
          transaction: t,
        });
        if (syncResult?.synced?.length) {
          results.eddDueSynced.push(...syncResult.synced);
        }
      } catch (err) {
        results.errors.push({ metric_id: metricId, message: err.message });
      }
    }

    await t.commit();
    return results;
  } catch (err) {
    await t.rollback();
    throw err;
  }
};

exports.getEntries = async (filters = {}) => {
  const { page = 1, pageSize = 20, entryDate, branchId, metricId, startDate, endDate } = filters;
  const where = { isDeleted: 0 };

  if (entryDate) where.entry_date = entryDate;
  if (branchId) where.branch_id = branchId;
  if (metricId) where.metric_id = metricId;
  if (startDate && endDate) where.entry_date = { [Op.between]: [startDate, endDate] };
  else if (startDate) where.entry_date = { [Op.gte]: startDate };
  else if (endDate) where.entry_date = { [Op.lte]: endDate };

  const { rows, count } = await DailyEntry.findAndCountAll({
    where,
    include: [
      { model: Metric, as: 'metric', include: [{ model: MetricCategory, as: 'category' }] },
      { model: Branch, as: 'branch', where: { isDeleted: 0 }, required: false },
      dueDateInclude,
    ],
    limit: Number(pageSize),
    offset: (page - 1) * pageSize,
    order: [['entry_date', 'DESC'], ['id', 'DESC']],
    distinct: true,
  });

  return {
    items: rows.map(serializeEntry),
    pagination: paginationMeta(count, page, pageSize),
  };
};

exports.getEntryById = async (id) => {
  const entry = await DailyEntry.findOne({
    where: { id, isDeleted: 0 },
    include: [
      { model: Metric, as: 'metric' },
      { model: Branch, as: 'branch' },
      dueDateInclude,
    ],
  });
  return serializeEntry(entry);
};

exports.getEntryForm = async (branchId, entryDate, options = {}) => {
  const assignedMetricIds = Array.isArray(options.metricIds)
    ? options.metricIds
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0)
    : [];
  const restrictToAssigned = assignedMetricIds.length > 0;

  const mappingWhere = { branch_id: branchId };
  if (restrictToAssigned) {
    mappingWhere.metric_id = { [Op.in]: assignedMetricIds };
  }

  const mappings = await MetricBranch.findAll({
    where: mappingWhere,
    include: [{
      model: Metric,
      as: 'metric',
      where: { isDeleted: 0, status: 1 },
      include: [{ model: MetricCategory, as: 'category' }],
    }],
    order: [
      [{ model: Metric, as: 'metric' }, 'display_order', 'ASC'],
      [{ model: Metric, as: 'metric' }, 'id', 'ASC'],
    ],
  });

  const entries = await DailyEntry.findAll({
    where: { branch_id: branchId, entry_date: entryDate, isDeleted: 0 },
    include: [dueDateInclude],
  });
  const entryMap = Object.fromEntries(entries.map((e) => [e.metric_id, e]));

  const items = await Promise.all(
    mappings.map(async (mapping) => {
      const metric = mapping.metric;
      if (!metric) return null;
      // EDD Due is not fillable in the entry form — values come from EDD Lead sync.
      if (isEddDueMetricName(metric.name)) return null;

      const targetValue = await targetService.getDailyTargetValue(metric.id, branchId, entryDate);
      const existing = entryMap[metric.id];
      const dueCount = metric.allow_future_date
        ? await countDueDatesOnDate(branchId, metric.id, entryDate)
        : 0;
      const serialized = serializeEntry(existing);

      if (metric.allow_future_date && serialized && serialized.is_auto_edd_due) {
        serialized.actual_value = dueCount;
      }

      const evaluationActual = metric.allow_future_date
        ? dueCount
        : existing
          ? existing.actual_value
          : null;

      return {
        metric,
        entry: serialized,
        dueCount,
        targetValue,
        evaluation:
          evaluationActual !== null && evaluationActual !== undefined
            ? evaluatePerformance(evaluationActual, targetValue, metric.higher_is_better)
            : null,
      };
    })
  );

  return { branchId, entryDate, items: items.filter(Boolean) };
};

exports.updateEntry = async (id, payload) => {
  const entry = await DailyEntry.findOne({
    where: { id, isDeleted: 0 },
    include: [dueDateInclude],
  });
  if (!entry) return null;

  const metric = await Metric.findOne({ where: { id: entry.metric_id, isDeleted: 0 } });
  const isAutoEddDue =
    Boolean(entry.remarks && String(entry.remarks).startsWith('Auto: EDD Due')) ||
    ((entry.dueDates || []).length === 0 && metric?.allow_future_date && payload.due_dates === undefined);

  // Auto EDD Due rows: keep actual in sync with due-date count; allow remarks-only updates.
  if (isAutoEddDue && metric?.allow_future_date) {
    const dueCount = await countDueDatesOnDate(entry.branch_id, entry.metric_id, entry.entry_date);
    const oldActual = entry.actual_value;
    const oldRemarks = entry.remarks;
    const nextRemarks =
      payload.remarks !== undefined ? payload.remarks : AUTO_EDD_DUE_REMARK;
    const t = await sequelize.transaction();
    try {
      await entry.update(
        {
          actual_value: dueCount,
          remarks: nextRemarks,
          updatedby: payload.updatedby,
        },
        { transaction: t }
      );
      if (
        !valuesEqual(oldActual, dueCount) ||
        !remarksEqual(oldRemarks, nextRemarks)
      ) {
        await writeEntryLog(
          {
            daily_entry_id: entry.id,
            branch_id: entry.branch_id,
            metric_id: entry.metric_id,
            entry_date: entry.entry_date,
            action: 'update',
            old_actual_value: oldActual,
            new_actual_value: dueCount,
            old_remarks: oldRemarks,
            new_remarks: nextRemarks,
            changed_by: payload.updatedby,
          },
          t
        );
      }
      await t.commit();
    } catch (err) {
      await t.rollback();
      throw err;
    }

    return serializeEntry(
      await DailyEntry.findOne({
        where: { id: entry.id, isDeleted: 0 },
        include: [
          { model: Metric, as: 'metric' },
          { model: Branch, as: 'branch' },
          dueDateInclude,
        ],
      })
    );
  }

  const previousDates = await collectEntryDueDates(entry.id);
  const oldActual = entry.actual_value;
  const oldRemarks = entry.remarks;
  const nextActual = payload.actual_value ?? entry.actual_value;
  const nextRemarks = payload.remarks !== undefined ? payload.remarks : entry.remarks;
  const nextDueDates =
    payload.due_dates !== undefined
      ? payload.due_dates
      : previousDates;

  await validateEntryPayload({
    metric_id: entry.metric_id,
    branch_id: entry.branch_id,
    entry_date: entry.entry_date,
    actual_value: nextActual,
    remarks: nextRemarks,
    due_dates: nextDueDates,
  }, { isUpdate: true });

  const t = await sequelize.transaction();
  try {
    const { due_dates, ...updateFields } = payload;
    await entry.update(updateFields, { transaction: t });
    if (payload.due_dates !== undefined || payload.actual_value !== undefined) {
      await syncDueDates(entry.id, nextDueDates, t);
    }

    if (
      !valuesEqual(oldActual, nextActual) ||
      !remarksEqual(oldRemarks, nextRemarks) ||
      !dueDatesEqual(previousDates, nextDueDates)
    ) {
      await writeEntryLog(
        {
          daily_entry_id: entry.id,
          branch_id: entry.branch_id,
          metric_id: entry.metric_id,
          entry_date: entry.entry_date,
          action: 'update',
          old_actual_value: oldActual,
          new_actual_value: nextActual,
          old_remarks: oldRemarks,
          new_remarks: nextRemarks,
          old_due_dates: previousDates,
          new_due_dates: nextDueDates,
          changed_by: payload.updatedby,
        },
        t
      );
    }

    if (metric?.allow_future_date) {
      await syncEddDueActuals({
        branchId: entry.branch_id,
        metricId: entry.metric_id,
        dates: [...new Set([...previousDates, ...normalizeDueDates(nextDueDates)])],
        createdby: payload.updatedby,
        transaction: t,
      });
    }

    await t.commit();
  } catch (err) {
    await t.rollback();
    throw err;
  }

  return serializeEntry(
    await DailyEntry.findOne({
      where: { id: entry.id, isDeleted: 0 },
      include: [
        { model: Metric, as: 'metric' },
        { model: Branch, as: 'branch' },
        dueDateInclude,
      ],
    })
  );
};

exports.deleteEntry = async (id, updatedby) => {
  const entry = await DailyEntry.findOne({
    where: { id, isDeleted: 0 },
    include: [{ model: Metric, as: 'metric' }],
  });
  if (!entry) return null;

  const previousDates = await collectEntryDueDates(entry.id);
  const branchId = entry.branch_id;
  const metricId = entry.metric_id;
  const allowFuture = Boolean(entry.metric?.allow_future_date);

  const t = await sequelize.transaction();
  try {
    await DailyEntryDueDate.destroy({
      where: { daily_entry_id: entry.id },
      transaction: t,
    });
    await entry.update({ isDeleted: 1, updatedby }, { transaction: t });
    await writeEntryLog(
      {
        daily_entry_id: entry.id,
        branch_id: branchId,
        metric_id: metricId,
        entry_date: entry.entry_date,
        action: 'delete',
        old_actual_value: entry.actual_value,
        old_remarks: entry.remarks,
        old_due_dates: previousDates,
        changed_by: updatedby,
      },
      t
    );

    if (allowFuture && previousDates.length) {
      await syncEddDueActuals({
        branchId,
        metricId,
        dates: previousDates,
        createdby: updatedby,
        transaction: t,
      });
    }

    await t.commit();
  } catch (err) {
    await t.rollback();
    throw err;
  }

  return entry;
};

exports.getEntryLogs = async (filters = {}) => {
  const {
    page = 1,
    pageSize = 50,
    branchId,
    metricId,
    entryId,
    action,
    entryDate,
    startDate,
    endDate,
  } = filters;

  const where = {};
  if (branchId) where.branch_id = branchId;
  if (metricId) where.metric_id = metricId;
  if (entryId) where.daily_entry_id = entryId;
  if (action) where.action = action;

  // entryDate filters the tracker entry's calendar date
  if (entryDate) where.entry_date = entryDate;

  // startDate/endDate filter when the change was logged (createdAt), in IST
  if (startDate && endDate) {
    where.createdAt = {
      [Op.between]: [
        dayjs.tz(startDate, TZ).startOf('day').toDate(),
        dayjs.tz(endDate, TZ).endOf('day').toDate(),
      ],
    };
  } else if (startDate) {
    where.createdAt = { [Op.gte]: dayjs.tz(startDate, TZ).startOf('day').toDate() };
  } else if (endDate) {
    where.createdAt = { [Op.lte]: dayjs.tz(endDate, TZ).endOf('day').toDate() };
  }

  const { rows, count } = await DailyEntryLog.findAndCountAll({
    where,
    include: [
      {
        model: Metric,
        as: 'metric',
        attributes: ['id', 'name', 'uom', 'data_type'],
        include: [{ model: MetricCategory, as: 'category', attributes: ['id', 'name'] }],
        required: false,
      },
      {
        model: Branch,
        as: 'branch',
        attributes: ['id', 'name'],
        required: false,
      },
    ],
    limit: Number(pageSize),
    offset: (Number(page) - 1) * Number(pageSize),
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    distinct: true,
  });

  return {
    items: rows.map((row) => {
      const json = typeof row.toJSON === 'function' ? row.toJSON() : { ...row };
      return json;
    }),
    pagination: paginationMeta(count, page, pageSize),
  };
};

exports.evaluateDaily = async (filters = {}) => {
  const { entryDate, branchId, metricId, regionId } = filters;
  const date = entryDate || todayInTz();

  const entryWhere = { entry_date: date, isDeleted: 0 };
  if (branchId) entryWhere.branch_id = branchId;
  if (metricId) entryWhere.metric_id = metricId;

  const branchWhere = { isDeleted: 0, status: 1 };
  if (regionId) branchWhere.region_id = regionId;

  const entries = await DailyEntry.findAll({
    where: entryWhere,
    include: [
      { model: Metric, as: 'metric', include: [{ model: MetricCategory, as: 'category' }] },
      { model: Branch, as: 'branch', where: branchWhere },
    ],
  });

  const items = await Promise.all(
    entries.map(async (entry) => {
      const targetValue = await targetService.getDailyTargetValue(
        entry.metric_id,
        entry.branch_id,
        date
      );
      const evaluation = evaluatePerformance(
        entry.actual_value,
        targetValue,
        entry.metric.higher_is_better
      );
      return { entry, targetValue, ...evaluation };
    })
  );

  return {
    date,
    summary: {
      totalMetrics: items.length,
      achieved: items.filter((r) => r.isAchieved).length,
      missed: items.filter((r) => r.isMissed).length,
      nearTarget: items.filter((r) => r.isNearTarget).length,
      overallAchievementPct: items.length
        ? parseFloat((items.reduce((s, r) => s + r.achievementPct, 0) / items.length).toFixed(2))
        : 0,
    },
    items,
  };
};

exports.evaluateMonthly = async (filters = {}) => {
  const { year, month, branchId, metricId, regionId } = filters;
  const y = Number(year) || nowInTz().year();
  const m = Number(month) || nowInTz().month() + 1;
  const monthStart = dayjs.tz(`${y}-${String(m).padStart(2, '0')}-01`, TZ);
  const daysInMonth = monthStart.daysInMonth();
  const startDate = monthStart.format('YYYY-MM-DD');
  const endDate = monthStart.endOf('month').format('YYYY-MM-DD');

  const entryWhere = { entry_date: { [Op.between]: [startDate, endDate] }, isDeleted: 0 };
  if (branchId) entryWhere.branch_id = branchId;
  if (metricId) entryWhere.metric_id = metricId;

  const branchWhere = { isDeleted: 0, status: 1 };
  if (regionId) branchWhere.region_id = regionId;

  const entries = await DailyEntry.findAll({
    where: entryWhere,
    include: [
      { model: Metric, as: 'metric' },
      { model: Branch, as: 'branch', where: branchWhere },
    ],
  });

  const grouped = {};
  for (const entry of entries) {
    const key = `${entry.branch_id}_${entry.metric_id}`;
    if (!grouped[key]) {
      grouped[key] = {
        branch: entry.branch,
        metric: entry.metric,
        branch_id: entry.branch_id,
        metric_id: entry.metric_id,
        cumulativeActual: 0,
        daysWithData: 0,
        daysAchieved: 0,
        daysMissed: 0,
      };
    }
    grouped[key].cumulativeActual += parseFloat(entry.actual_value);
    grouped[key].daysWithData += 1;

    const dailyTarget = await targetService.getDailyTargetValue(
      entry.metric_id,
      entry.branch_id,
      entry.entry_date
    );
    const dailyEval = evaluatePerformance(entry.actual_value, dailyTarget, entry.metric.higher_is_better);
    if (dailyEval.isAchieved) grouped[key].daysAchieved += 1;
    if (dailyEval.isMissed) grouped[key].daysMissed += 1;
  }

  const items = await Promise.all(
    Object.values(grouped).map(async (g) => {
      const monthlyTarget = await targetService.getMonthlyTargetValue(
        g.metric_id,
        g.branch_id,
        y,
        m,
        daysInMonth
      );
      const evaluation = evaluatePerformance(g.cumulativeActual, monthlyTarget, g.metric.higher_is_better);
      return {
        branch: g.branch,
        metric: g.metric,
        cumulativeActual: parseFloat(g.cumulativeActual.toFixed(2)),
        monthlyTarget,
        daysWithData: g.daysWithData,
        daysAchieved: g.daysAchieved,
        daysMissed: g.daysMissed,
        variance: evaluation.difference,
        ...evaluation,
      };
    })
  );

  return {
    year: y,
    month: m,
    summary: {
      totalCombinations: items.length,
      achieved: items.filter((i) => i.isAchieved).length,
      missed: items.filter((i) => i.isMissed).length,
      overallAchievementPct: items.length
        ? parseFloat((items.reduce((s, i) => s + i.achievementPct, 0) / items.length).toFixed(2))
        : 0,
    },
    items,
  };
};
