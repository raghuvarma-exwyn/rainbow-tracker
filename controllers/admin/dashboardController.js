const dashboardService = require('../../services/admin/dashboardService');
const sequelize = require('../../models').sequelize;
const ExcelJS = require("exceljs");

module.exports = {

  // ================= Dashboard =================
  async getDashboardData(req, res) {
    //return res.json(req.user);
    try {
      const data = await dashboardService.getDashboardData(req.query);
      return res.status(200).json({
        data,
        message: 'Dashboard Data fetched successfully',
        status: 200,
        success: true,
      });
    } catch (err) {
      return res.status(500).json({
        data: [],
        message: err.message,
        status: 500,
        success: false,
      });
    }
  },
  async getDoctorVideoUsageData(req, res) {
    try {
      const { date, download } = req.query;

      const report = await dashboardService.getVideoCallLogsByDate({ date });

      // 🔹 Excel Download
      if (download === 'true') {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Doctor Usage');

        worksheet.columns = [
          { header: 'Doctor Name', key: 'name', width: 25 },
          { header: 'Total Calls', key: 'total_calls', width: 15 },
          { header: 'Total Minutes', key: 'total_minutes', width: 18 },
          { header: 'Avg Minutes', key: 'avg_minutes', width: 15 },
          { header: 'First Call', key: 'first_call', width: 25 },
          { header: 'Last Call', key: 'last_call', width: 25 }
        ];

        report.forEach(row => {
          worksheet.addRow({
            ...row,
            total_minutes: Math.round(row.total_minutes || 0),
            avg_minutes: Math.round(row.avg_minutes || 0)
          });
        });

        worksheet.getRow(1).font = { bold: true };

        // ✅ Generate buffer instead of streaming
        const buffer = await workbook.xlsx.writeBuffer();

        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
          'Content-Disposition',
          `attachment; filename=Doctor_Usage_${date}.xlsx`
        );
        res.setHeader('Content-Length', buffer.length);

        return res.send(buffer); // ✅ ONLY this
      }

      // 🔹 JSON Response
      return res.json({
        success: true,
        data: report
      });

    } catch (err) {
      console.error(err);
      return res.status(500).json({
        data : err,
        success: false,
        message: 'Error generating report'
      });
    }
  }
};
