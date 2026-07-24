const SUPER_ADMIN_ROLE_ID = 1;

module.exports = (module, action, options = {}) => {
  const { legacyModule = null } = options;

  return (req, res, next) => {
    const user = req.user;

    if (user.user.role_id === SUPER_ADMIN_ROLE_ID) {
      return next();
    }

    const permissions = user.permissions || {};

    if (permissions[module]?.includes(action)) {
      return next();
    }

    if (legacyModule && permissions[legacyModule]?.includes(action)) {
      return next();
    }

    return res.status(403).json({
      message: `Access denied: ${module} - ${action}`,
    });
  };
};