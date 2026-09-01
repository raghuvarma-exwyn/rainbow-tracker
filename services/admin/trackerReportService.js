const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const dailyEntryService = require('./dailyEntryService');
const trackerDashboardService = require('./trackerDashboardService');
const { dayjs, TZ, nowInTz } = require('../../utils/performanceTracker.helper');

async function buildReportRows(filters, reportType) {
  switch (reportType) {
    case 'daily': {
      const data = await dailyEntryService.evaluateDaily(filters);
      return data.items.map((item) => ({
        Date: data.date,
        Branch: item.entry.branch?.name,
        Metric: item.entry.metric?.name,
        'Metric Category': item.entry.metric?.category?.name,
        UOM: item.entry.metric?.uom,
        Actual: item.actualValue,
        Target: item.targetValue,
        Difference: item.difference,
        'Achievement %': item.achievementPct,
        Status: item.status,
        Remarks: item.entry.remarks,
      }));
    }
    case 'monthly': {
      const data = await dailyEntryService.evaluateMonthly(filters);
      return data.items.map((item) => ({
        Year: data.year,
        Month: data.month,
        Branch: item.branch?.name,
        Metric: item.metric?.name,
        'Cumulative Actual': item.cumulativeActual,
        'Monthly Target': item.monthlyTarget,
        Variance: item.variance,
        'Achievement %': item.achievementPct,
        'Days Achieved': item.daysAchieved,
        'Days Missed': item.daysMissed,
        Status: item.status,
      }));
    }
    case 'metric-wise': {
      const data = await dailyEntryService.evaluateMonthly(filters);
      const byMetric = {};
      for (const item of data.items) {
        const name = item.metric?.name || 'Unknown';
        if (!byMetric[name]) {
          byMetric[name] = {
            Metric: name,
            UOM: item.metric?.uom,
            'Total Actual': 0,
            'Total Target': 0,
            'Days Achieved': 0,
            'Days Missed': 0,
            Count: 0,
          };
        }
        byMetric[name]['Total Actual'] += item.cumulativeActual;
        byMetric[name]['Total Target'] += item.monthlyTarget || 0;
        byMetric[name]['Days Achieved'] += item.daysAchieved;
        byMetric[name]['Days Missed'] += item.daysMissed;
        byMetric[name].Count += 1;
      }
      return Object.values(byMetric).map((r) => ({
        ...r,
        'Achievement %': r['Total Target'] > 0
          ? parseFloat(((r['Total Actual'] / r['Total Target']) * 100).toFixed(2))
          : 0,
      }));
    }
    case 'location-wise': {
      const data = await dailyEntryService.evaluateMonthly(filters);
      const byBranch = {};
      for (const item of data.items) {
        const name = item.branch?.name || 'Unknown';
        if (!byBranch[name]) {
          byBranch[name] = {
            Branch: name,
            'Total Actual': 0,
            'Total Target': 0,
            'Metrics Achieved': 0,
            'Metrics Missed': 0,
            Count: 0,
          };
        }
        byBranch[name]['Total Actual'] += item.cumulativeActual;
        byBranch[name]['Total Target'] += item.monthlyTarget || 0;
        if (item.isAchieved) byBranch[name]['Metrics Achieved'] += 1;
        if (item.isMissed) byBranch[name]['Metrics Missed'] += 1;
        byBranch[name].Count += 1;
      }
      return Object.values(byBranch).map((r) => ({
        ...r,
        'Achievement %': r['Total Target'] > 0
          ? parseFloat(((r['Total Actual'] / r['Total Target']) * 100).toFixed(2))
          : 0,
      }));
    }
    case 'target-vs-actual': {
      const data = await dailyEntryService.evaluateDaily({
        entryDate: filters.entryDate || filters.date,
        branchId: filters.branchId,
        metricId: filters.metricId,
        regionId: filters.regionId,
      });
      return data.items.map((item) => ({
        Date: data.date,
        Branch: item.entry.branch?.name,
        Metric: item.entry.metric?.name,
        Target: item.targetValue,
        Actual: item.actualValue,
        Difference: item.difference,
        'Achievement %': item.achievementPct,
        Status: item.status,
      }));
    }
    case 'trend': {
      const trends = await trackerDashboardService.getTrendData({
        ...filters,
        period: filters.period || 'daily',
      });
      return trends.map((t) => ({
        Period: t.date || t.period,
        Branch: t.branchName,
        Metric: t.metricName,
        Actual: t.actual,
        Target: t.target,
        'Achievement %': t.achievementPct,
        Status: t.status,
        Count: t.count,
      }));
    }
    default:
      return [];
  }
}

exports.getReport = async (filters, reportType = 'daily') => {
  const rows = await buildReportRows(filters, reportType);
  return {
    reportType,
    generatedAt: nowInTz().format(),
    totalRows: rows.length,
    rows,
  };
};

exports.exportToExcel = async (filters, reportType = 'daily') => {
  const rows = await buildReportRows(filters, reportType);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(`Report ${reportType}`);

  if (!rows.length) {
    sheet.addRow(['No data available']);
    return workbook;
  }

  const headers = Object.keys(rows[0]);
  sheet.addRow(headers);
  sheet.getRow(1).font = { bold: true };
  rows.forEach((row) => sheet.addRow(headers.map((h) => row[h])));
  sheet.columns.forEach((col) => { col.width = 18; });

  return workbook;
};

exports.exportToPdf = async (filters, reportType = 'daily') => {
  const rows = await buildReportRows(filters, reportType);
  const title = `Tracker Report - ${reportType.replace('-', ' ').toUpperCase()}`;
  const generatedAt = nowInTz().format('DD MMM YYYY HH:mm');

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).text(title, { align: 'center' });
    doc.fontSize(10).text(`Generated: ${generatedAt}`, { align: 'center' });
    doc.moveDown();

    if (!rows.length) {
      doc.text('No data available for the selected filters.');
      doc.end();
      return;
    }

    const headers = Object.keys(rows[0]);
    const colWidth = (doc.page.width - 80) / headers.length;
    let y = doc.y;

    doc.font('Helvetica-Bold').fontSize(8);
    headers.forEach((h, i) => {
      doc.text(String(h).substring(0, 20), 40 + i * colWidth, y, { width: colWidth - 4 });
    });
    y += 16;
    doc.font('Helvetica').fontSize(7);

    for (const row of rows.slice(0, 100)) {
      if (y > doc.page.height - 60) {
        doc.addPage();
        y = 40;
      }
      headers.forEach((h, i) => {
        doc.text(String(row[h] ?? ''), 40 + i * colWidth, y, { width: colWidth - 4 });
      });
      y += 14;
    }

    if (rows.length > 100) {
      doc.moveDown().text(`... and ${rows.length - 100} more rows. Export to Excel for full data.`);
    }

    doc.end();
  });
};
