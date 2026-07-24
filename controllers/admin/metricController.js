const metricService = require('../../services/admin/metricService');

const auditUser = (req) => req.user?.name || req.user?.email || String(req.user?.id || 'system');

module.exports = {
  async createMetric(req, res) {
    try {
      const { branchIds, ...payload } = req.body;
      const data = await metricService.createMetric({ ...payload, createdby: auditUser(req) }, branchIds || []);
      return res.status(200).json({ data, message: 'Metric created successfully', status: 200, success: true });
    } catch (err) {
      return res.status(err.statusCode || 500).json({ message: err.message, status: err.statusCode || 500, success: false });
    }
  },

  async getMetrics(req, res) {
    try {
      const data = await metricService.getMetrics(req.query);
      return res.status(200).json({ data, message: 'Metrics fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async getMetricById(req, res) {
    try {
      const data = await metricService.getMetricById(req.params.id);
      if (!data) return res.status(404).json({ message: 'Metric not found', status: 404, success: false });
      return res.status(200).json({ data, message: 'Metric fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async updateMetric(req, res) {
    try {
      const { branchIds, ...payload } = req.body;
      const data = await metricService.updateMetric(req.params.id, { ...payload, updatedby: auditUser(req) }, branchIds);
      if (!data) return res.status(404).json({ message: 'Metric not found', status: 404, success: false });
      return res.status(200).json({ data, message: 'Metric updated successfully', status: 200, success: true });
    } catch (err) {
      return res.status(err.statusCode || 500).json({ message: err.message, status: err.statusCode || 500, success: false });
    }
  },

  async deleteMetric(req, res) {
    try {
      const data = await metricService.deleteMetric(req.params.id, auditUser(req));
      if (!data) return res.status(404).json({ message: 'Metric not found', status: 404, success: false });
      return res.status(200).json({ data: [], message: 'Metric deleted successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async updateMetricOrder(req, res) {
    try {
      const orders = Array.isArray(req.body) ? req.body : req.body.items;

      if (!Array.isArray(orders) || orders.length === 0) {
        return res.status(200).json({
          data: [],
          message: 'Invalid payload',
          status: 200,
          success: false,
        });
      }

      await metricService.updateOrder(orders);

      return res.status(200).json({
        data: [],
        message: 'Metric order updated successfully',
        status: 200,
        success: true,
      });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },
};
