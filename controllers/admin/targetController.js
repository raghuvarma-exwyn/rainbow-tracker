const targetService = require('../../services/admin/targetService');

const auditUser = (req) => req.user?.name || req.user?.email || String(req.user?.id || 'system');

module.exports = {
  async createTarget(req, res) {
    try {
      const data = await targetService.createTarget({ ...req.body, createdby: auditUser(req) });
      return res.status(200).json({ data, message: 'Target created successfully', status: 200, success: true });
    } catch (err) {
      return res.status(err.statusCode || 500).json({ message: err.message, status: err.statusCode || 500, success: false });
    }
  },

  async getTargets(req, res) {
    try {
      const data = await targetService.getTargets(req.query);
      return res.status(200).json({ data, message: 'Targets fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async getTargetById(req, res) {
    try {
      const data = await targetService.getTargetById(req.params.id);
      if (!data) return res.status(404).json({ message: 'Target not found', status: 404, success: false });
      return res.status(200).json({ data, message: 'Target fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async updateTarget(req, res) {
    try {
      const data = await targetService.updateTarget(req.params.id, { ...req.body, updatedby: auditUser(req) });
      if (!data) return res.status(404).json({ message: 'Target not found', status: 404, success: false });
      return res.status(200).json({ data, message: 'Target updated successfully', status: 200, success: true });
    } catch (err) {
      return res.status(err.statusCode || 500).json({ message: err.message, status: err.statusCode || 500, success: false });
    }
  },

  async deleteTarget(req, res) {
    try {
      const data = await targetService.deleteTarget(req.params.id, auditUser(req));
      if (!data) return res.status(404).json({ message: 'Target not found', status: 404, success: false });
      return res.status(200).json({ data: [], message: 'Target deleted successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },
};
