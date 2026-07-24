const metricCategoryService = require('../../services/admin/metricCategoryService');

const auditUser = (req) => req.user?.name || req.user?.email || String(req.user?.id || 'system');

module.exports = {
  async createMetricCategory(req, res) {
    try {
      const data = await metricCategoryService.createMetricCategory({ ...req.body, createdby: auditUser(req) });
      return res.status(200).json({ data, message: 'Metric category created successfully', status: 200, success: true });
    } catch (err) {
      return res.status(err.statusCode || 500).json({ message: err.message, status: err.statusCode || 500, success: false });
    }
  },

  async getMetricCategories(req, res) {
    try {
      const data = await metricCategoryService.getMetricCategories(req.query);
      return res.status(200).json({ data, message: 'Metric categories fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async getMetricCategoryById(req, res) {
    try {
      const data = await metricCategoryService.getMetricCategoryById(req.params.id);
      if (!data) return res.status(404).json({ message: 'Metric category not found', status: 404, success: false });
      return res.status(200).json({ data, message: 'Metric category fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async updateMetricCategory(req, res) {
    try {
      const data = await metricCategoryService.updateMetricCategory(req.params.id, { ...req.body, updatedby: auditUser(req) });
      if (!data) return res.status(404).json({ message: 'Metric category not found', status: 404, success: false });
      return res.status(200).json({ data, message: 'Metric category updated successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async deleteMetricCategory(req, res) {
    try {
      const data = await metricCategoryService.deleteMetricCategory(req.params.id, auditUser(req));
      if (!data) return res.status(404).json({ message: 'Metric category not found', status: 404, success: false });
      return res.status(200).json({ data: [], message: 'Metric category deleted successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },
};
