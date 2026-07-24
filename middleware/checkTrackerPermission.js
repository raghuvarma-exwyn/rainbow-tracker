const checkPermission = require('./checkPermission');
const { LEGACY_TRACKER_MODULE } = require('../constants/trackerPermissions');

module.exports = (module, action) =>
  checkPermission(module, action, { legacyModule: LEGACY_TRACKER_MODULE });
