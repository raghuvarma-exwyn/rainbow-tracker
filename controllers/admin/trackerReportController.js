const trackerReportService = require('../../services/admin/trackerReportService');

module.exports = {
  async getReport(req, res) {
    try {
      const reportType = req.params.type || 'daily';
      const data = await trackerReportService.getReport(req.query, reportType);
      return res.status(200).json({ data, message: 'Report generated successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async exportExcel(req, res) {
    try {
      const reportType = req.query.reportType || 'daily';
      const workbook = await trackerReportService.exportToExcel(req.query, reportType);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=tracker-${reportType}-${Date.now()}.xlsx`);
      await workbook.xlsx.write(res);
      res.end();
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async exportPdf(req, res) {
    try {
      const reportType = req.query.reportType || 'daily';
      const buffer = await trackerReportService.exportToPdf(req.query, reportType);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=tracker-${reportType}-${Date.now()}.pdf`);
      res.send(buffer);
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },
};
