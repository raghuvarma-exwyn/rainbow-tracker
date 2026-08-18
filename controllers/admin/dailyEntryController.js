const dailyEntryService = require('../../services/admin/dailyEntryService');

const auditUser = (req) => req.user?.user?.first_name + ' ' + req.user?.user?.last_name || req.user?.user?.email || String(req.user?.user?.id || 'system');
const requestRoleId = (req) => Number(req.user?.user?.role_id || req.user?.roleId || 0);

module.exports = {
  async createEntry(req, res) {
    try {
      const data = await dailyEntryService.createEntry(
        { ...req.body, createdby: auditUser(req) },
        { roleId: requestRoleId(req) }
      );
      return res.status(200).json({ data, message: 'Daily entry created successfully', status: 200, success: true });
    } catch (err) {
      return res.status(err.statusCode || 500).json({ message: err.message, status: err.statusCode || 500, success: false });
    }
  },

  async createBulkEntries(req, res) {
    try {
      const data = await dailyEntryService.createBulkEntries(
        { ...req.body, createdby: auditUser(req) },
        { roleId: requestRoleId(req) }
      );
      return res.status(200).json({ data, message: 'Bulk entries processed', status: 200, success: true });
    } catch (err) {
      return res.status(err.statusCode || 500).json({ message: err.message, status: err.statusCode || 500, success: false });
    }
  },

  async getEntries(req, res) {
    try {
      const data = await dailyEntryService.getEntries(req.query);
      return res.status(200).json({ data, message: 'Entries fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async getEntryLogs(req, res) {
    try {
      const data = await dailyEntryService.getEntryLogs(req.query);
      return res.status(200).json({ data, message: 'Entry logs fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async getEntryForm(req, res) {
    try {
      const { branchId, entryDate } = req.query;
      if (!branchId || !entryDate) {
        return res.status(400).json({ message: 'branchId and entryDate are required', status: 400, success: false });
      }
      const roleId = requestRoleId(req);
      const assignedMetricIds = Array.isArray(req.user?.metricIds)
        ? req.user.metricIds
        : [];
      const data = await dailyEntryService.getEntryForm(branchId, entryDate, {
        metricIds: roleId === 1 ? null : assignedMetricIds,
      });
      return res.status(200).json({ data, message: 'Entry form fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async getEntryById(req, res) {
    try {
      const data = await dailyEntryService.getEntryById(req.params.id);
      if (!data) return res.status(404).json({ message: 'Entry not found', status: 404, success: false });
      return res.status(200).json({ data, message: 'Entry fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async updateEntry(req, res) {
    try {
      const roleId = requestRoleId(req);
      const data = await dailyEntryService.updateEntry(
        req.params.id,
        { ...req.body, updatedby: auditUser(req) },
        { roleId }
      );
      if (!data) return res.status(404).json({ message: 'Entry not found', status: 404, success: false });
      return res.status(200).json({ data, message: 'Entry updated successfully', status: 200, success: true });
    } catch (err) {
      return res.status(err.statusCode || 500).json({ message: err.message, status: err.statusCode || 500, success: false });
    }
  },

  async deleteEntry(req, res) {
    try {
      const data = await dailyEntryService.deleteEntry(req.params.id, auditUser(req));
      if (!data) return res.status(404).json({ message: 'Entry not found', status: 404, success: false });
      return res.status(200).json({ data: [], message: 'Entry deleted successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async evaluateDaily(req, res) {
    try {
      const data = await dailyEntryService.evaluateDaily(req.query);
      return res.status(200).json({ data, message: 'Daily evaluation fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },

  async evaluateMonthly(req, res) {
    try {
      const data = await dailyEntryService.evaluateMonthly(req.query);
      return res.status(200).json({ data, message: 'Monthly evaluation fetched successfully', status: 200, success: true });
    } catch (err) {
      return res.status(500).json({ message: err.message, status: 500, success: false });
    }
  },
};
