const SUPER_ADMIN_ROLE_ID = 1;

const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    const user = req.user;

    // 🔥 SUPER ADMIN OVERRIDE
    if (user.role_id === SUPER_ADMIN_ROLE_ID) {
      return next();
    }

    // ❌ normal role check
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({
        message: "Access denied"
      });
    }

    next();
  };
};

module.exports = authorizeRoles;