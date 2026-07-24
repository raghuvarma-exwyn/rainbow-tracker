const trackerDashboardService = require('../../services/admin/trackerDashboardService');

module.exports = {
  async getDashboard(req, res) {
    try {
      const data = await trackerDashboardService.getDashboard(req.query);
      return res.status(200).json({ data, message: 'Dashboard data fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(err.statusCode || 500).json({ message: err.message, status: err.statusCode || 500, success: false });
    }
  },

  async getTrends(req, res) {
    try {
      const data = await trackerDashboardService.getTrendData(req.query);
      return res.status(200).json({ data, message: 'Trend data fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async getMissingEntryAlerts(req, res) {
    try {
      const data = await trackerDashboardService.getMissingEntries(req.query);
      return res.status(200).json({ data, message: 'Missing entry alerts fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },
};
