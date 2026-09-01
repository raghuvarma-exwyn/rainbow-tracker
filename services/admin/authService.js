const httpClient = require('../../utils/httpClient');
const { HIS_URL, CMS_URL, STG_URL } = require('../../config/config');
const pool = require('../../config/db');
const bcrypt = require('bcrypt');
const { cleanText,generateUserCreationEmail } = require('../../utils/utils');

const SALT_ROUNDS = 12;
const Branch = require('../../models').branches;
const Region = require('../../models').regions;
const User = require('../../models').users;
const Role = require('../../models').roles;
const Permission = require('../../models').permissions;
const Metric = require('../../models').metrics;

const comparePasswords = async (plainPassword, hashedPassword) => {
  const match = await bcrypt.compare(plainPassword, hashedPassword);
  return match;
};
const checkPasswordReuse = async (newPassword, oldHashedPassword) => {
  const isSame = await bcrypt.compare(newPassword, oldHashedPassword);
  return isSame;
}
const hashPassword = async (plainPassword) => {
  const saltRounds = 10; // 10 is secure and fast enough for most use-cases
  const hashedPassword = await bcrypt.hash(plainPassword, saltRounds);
  return hashedPassword;
};

exports.login = async (payload) => {
  if (!payload.email_id || !payload.password) {
    return {
      status: 400,
      message: 'Email and password are required',
      data: []
    };
  }
  const existingUser = await User.findOne({
    where: {
      email_id: payload.email_id
    },
    include: [
      {
        model: Role,
        as: "role",
        attributes: ["id", "role_name"],
        include: [
          {
            model: Permission,
            as: "permissions",
            attributes: ["id", "module", "action"]
          }
        ]
      },
        {
          model: Branch,
          as: "branches",
          through: { attributes: [] },
          include: [
            {
              model: Region,
              as: "region",
              attributes: [
                "id",
                "region_id",
                "name",
              ],
            },
          ],
        },
        {
          model: Metric,
          as: "metrics",
          attributes: ["id", "name"],
          through: { attributes: [] },
          required: false,
        },
      ]
    });

  if (!existingUser) {
    return {
      status: 404,
      message: 'User details not found for given Email Address',
      data: []
    };
  }
  console.log(existingUser);
  if (Number(existingUser.isDeleted) === 1 || Number(existingUser.status) !== 1) {
    return {
      status: 403,
      message: 'Your account has been deactivated. Please contact the administrator.',
      data: []
    };
  }
  if (!existingUser.password) {
    return {
      status: 400,
      message: 'Password not set. Please reset password.',
      reset_password: 1,
      data: []
    };
  }

  const isMatch = await bcrypt.compare(
    payload.password,
    existingUser.password
  );


  if (!isMatch) {
    return {
      status: 401,
      message: 'Invalid Credentials',
      data: []
    };
  }
  const permissions = {};

  existingUser.role.permissions.forEach((perm) => {
    if (!permissions[perm.module]) {
      permissions[perm.module] = [];
    }

    permissions[perm.module].push(perm.action);
  });
  const menu = Object.keys(permissions).map((module) => ({
    name: module,
    route: `/${module}` // simple dynamic route
  }));
  const userData = existingUser.get({ plain: true });
  userData.role = 'admin';

  return {
    status: 200,
    message: "Logged in successfully",
    data: {
      ...userData,
      role: existingUser.role.role_name,
      permissions,
      menu
    },
    reset_password: 0
  };
};

exports.resetPassword = async (payload) => {
  const existingUser = await User.findOne({ where: { email_id: payload.emailId } });
  if (!existingUser) {
    throw new Error('User details not found for given credentials');
  }

  const encryptedPassword = await hashPassword(payload.password);
  existingUser.password = encryptedPassword; // This will trigger Sequelize's hook to hash it
  await existingUser.update({ password: encryptedPassword,reset_password : 0 });
  return { data: existingUser, status: 200, reset_password: 0, message: 'Password reset successfully' };
};
exports.changePassword = async (payload) => {
  const plain = payload.oldPassword;
  const existingUser = await User.findOne({ where: { email_id: payload.email_id } });
  const hashed = existingUser.password;
  if (!existingUser) {
    throw new Error('User details not found for given credentials');
  }
  const isOldMatch = await comparePasswords(plain, hashed);
  if (!isOldMatch) {
    throw new Error('Please enter valid current password');
  }
  const isOldPassword = await checkPasswordReuse(payload.newPassword, existingUser.password);
  if (isOldPassword) {
    throw new Error("New password shouldn't be same as current password");
  }
  const encryptedPassword = await hashPassword(payload.newPassword);
  existingUser.password = encryptedPassword; // This will trigger Sequelize's hook to hash it
  await existingUser.update({ password: encryptedPassword });
  return { data: existingUser, status: 200, reset_password: 0, message: 'Password changed successfully' };
};

exports.updateFcmToken = async (email_id, token) => {
  try {
    const existingUser = await User.findOne({
      where: { email_id },
      include: [
        {
          model: Role,
          as: "role",
          attributes: ["id", "role_name"],
          include: [
            {
              model: Permission,
              as: "permissions",
              attributes: ["module", "action"]
            }
          ]
        },
        {
          model: Branch,
          as: "branches",
          attributes: ["id", "branch_id", "name","region_id"],
          through: { attributes: [] },
          include: [
            {
              model: Region,
              as: "region",
              attributes: [
                "id",
                "region_id",
                "name",
              ],
            },
          ],
        },
        {
          model: Metric,
          as: "metrics",
          attributes: ["id", "name"],
          through: { attributes: [] },
          required: false,
        },
      ]
    });

    if (!existingUser) {
      return {
        status: 404,
        message: "User not found"
      };
    }

    // ✅ Update FCM token
    await existingUser.update({ fcm_token: token });

    let permissionList = [];

    // 🔥 SUPER ADMIN (role_id == 1)
    if (existingUser.role?.id === 1) {
      permissionList = await Permission.findAll({
        attributes: ["module", "action"]
      });
    } else {
      permissionList = existingUser.role?.permissions || [];
    }

    // 🧠 Build permissions object
    const permissions = {};

    permissionList.forEach((perm) => {
      if (!permissions[perm.module]) {
        permissions[perm.module] = [];
      }
      permissions[perm.module].push(perm.action);
    });

    // 📋 Build menu
    const menu = Object.keys(permissions).map((module) => ({
      name: module,
      route: `/${module}`
    }));

    // 🏢 Branches
    // const branches = existingUser.branches.map((b) => ({
    //   id: b.id,
    //   name: b.name
    // }));

    const branchIds = existingUser.branches.map((b) => b.id);
    const metrics = existingUser.metrics || [];
    const metricIds = metrics.map((m) => m.id);

    return {
      user: existingUser,
      role: existingUser.role?.role_name || null,
      permissions,
      menu,
      branches : existingUser.branches,
      branchIds,
      metrics,
      metricIds
    };

  } catch (error) {
    console.error("FCM update error:", error);
    return {
      status: 500,
      message: "Something went wrong"
    };
  }
};
exports.updatePassword = async (careproviderCode, password) => {
  const existingUser = await User.findOne({ where: { new_doctor_UID: careproviderCode } });
  if (!existingUser) {
    throw new Error('User details not found for given credentials');
  }
  const encryptedPassword = await hashPassword(password);
  existingUser.password = encryptedPassword; // This will trigger Sequelize's hook to hash it
  await existingUser.update({ password: encryptedPassword });
  return { data: existingUser, status: 200, reset_password: 0, message: 'Password updated successfully' };
};

