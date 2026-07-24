const jwt = require("jsonwebtoken");
const { validateOrgToken } = require('../utils/jwt-utils');


const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      error: 'Access token required',
      code: 'NO_TOKEN'
    });
  }
  const verification = validateOrgToken(token);

  if (!verification.success) {
    const statusCode = verification.error === 'TOKEN_EXPIRED' ? 401 : 403;
    return res.status(statusCode).json({
      error: verification.error,
      details: verification.details
    });
  }

  //req.user = verification.user;
  return next();
};

module.exports = authenticateToken;
