const { verifyToken } = require("../utils/jwt-utils");

module.exports = (req, _res, next) => {
  const authHeader = req.headers.authorization;

  // Default for public / unauthenticated requests
  req.logContext = {
    role: "public",
    id: "anonymous"
  };

  if (!authHeader?.startsWith("Bearer ")) {
    return next();
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = verifyToken(token);
    const user = decoded?.user;

    if (user) {
      const role = user.role || "unknown";
      let id = "unknown"; 

      if (role === "doctor") {
        id = user.new_doctor_UID;
      } else if (role === "patient") {
        id = user.mobile_no;
      } else {
        id = user.email_id;
      }

      req.logContext = {
        role,
        id: id || "unknown"
      };
    }
  } catch (err) {
    req.logContext = {
      role: "invalid-token",
      id: "unknown"
    };
  }

  next();
};
