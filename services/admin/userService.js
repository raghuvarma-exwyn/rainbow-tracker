const { Op } = require("sequelize");

const Branch = require('../../models').branches;
const User = require('../../models').users;
const Role = require('../../models').roles;
const Permission = require('../../models').permissions;
const Metric = require('../../models').metrics;
const bcrypt = require("bcrypt");
const { cleanText, generateUserCreationEmail } = require('../../utils/utils');
const sendMail = require('../../utils/mail');

const splitName = (fullName) => {
  const parts = fullName.trim().split(" ");

  return {
    first_name: parts[0] || "",
    middle_name: parts.length > 2 ? parts.slice(1, -1).join(" ") : "",
    last_name: parts.length > 1 ? parts[parts.length - 1] : ""
  };
};

const generatePassword = () => {
  return "12345678";
};

const normalizeIdArray = (values) => {
  if (!Array.isArray(values)) return null;
  return [
    ...new Set(
      values
        .map((value) => Number(value))
        .filter((id) => Number.isInteger(id) && id > 0)
    ),
  ];
};

const resolveAssignableMetricIds = async (branchIds, metricIds) => {
  const normalizedMetricIds = normalizeIdArray(metricIds) || [];
  if (!normalizedMetricIds.length) return [];

  const normalizedBranchIds = normalizeIdArray(branchIds) || [];
  if (!normalizedBranchIds.length) return [];

  const metrics = await Metric.findAll({
    where: {
      id: { [Op.in]: normalizedMetricIds },
      isDeleted: 0,
      status: 1,
    },
    include: [
      {
        model: Branch,
        as: "branches",
        attributes: ["id"],
        through: { attributes: [] },
        where: { id: { [Op.in]: normalizedBranchIds } },
        required: true,
      },
    ],
    attributes: ["id"],
  });

  return metrics.map((metric) => metric.id);
};

const metricListInclude = {
  model: Metric,
  as: "metrics",
  attributes: ["id", "name", "category_id", "uom", "data_type", "status"],
  through: { attributes: [] },
  required: false,
};

exports.createUser = async (payload) => {
  try {
    const {
      name,
      email,
      mobile,
      regionId,
      branchId,
      metricIds,
      role
    } = payload;
    // 🔍 Check duplicates (email OR mobile)
    const existingUser = await User.findOne({
      where: {
        [Op.or]: [
          { email_id: email }
        ]
      }
    });
    if (existingUser) {
      if (existingUser.email_id === email) {
        throw new Error("Email already exists");
      }
    }

    // 🧩 Split name
    const { first_name, middle_name, last_name } = splitName(name);

    // 🔐 Generate password
    const plainPassword = generatePassword();

    // 🔒 Hash password
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    // ✅ Create user
    const user = await User.create({
      first_name,
      middle_name,
      last_name,
      email_id: email,
      mobile_no: mobile,
      role_id: role,
      password: hashedPassword
    });

    // 🔗 Assign branches
    const normalizedBranchIds = normalizeIdArray(branchId) || [];
    if (normalizedBranchIds.length > 0) {
      await user.setBranches(normalizedBranchIds);
    }

    // 🔗 Assign metrics (must belong to selected units)
    if (Array.isArray(metricIds)) {
      const assignableMetricIds = await resolveAssignableMetricIds(
        normalizedBranchIds,
        metricIds
      );
      await user.setMetrics(assignableMetricIds);
    }

    const mailData = {
      name: name,
      username: email,
      password: plainPassword,
      login_url: process.env.BASE_URL + "/admin/login",
    };

    // 📧 Send credentials
    const userCreationEmailHtml = await generateUserCreationEmail(mailData);

    await sendMail(
      email,
      `Rainbow Daily Tracker - Account Created Successfully`,
      userCreationEmailHtml,
      []
    );

    return user;

  } catch (error) {
    console.error("Create user error:", error);
    throw error;
  }
};

exports.updateUser = async (id, payload) => {
  try {
    const {
      name,
      email,
      mobile,
      regionId,
      branchId,
      metricIds,
      role,
      status,
      password // optional
    } = payload;

    // 🔍 Find user
    const user = await User.findByPk(id);

    if (!user) {
      throw new Error("User not found");
    }

    // 🧩 Split name
    let first_name = user.first_name;
    let middle_name = user.middle_name;
    let last_name = user.last_name;

    if (name) {
      const split = splitName(name);
      first_name = split.first_name;
      middle_name = split.middle_name;
      last_name = split.last_name;
    }

    // 🔐 Handle password update (optional)
    let updatedPassword = user.password;

    if (password) {
      updatedPassword = await bcrypt.hash(password, 10);
    }

    // ✅ Update user
    await user.update({
      first_name,
      middle_name,
      last_name,
      status,
      email_id: email ?? user.email_id,
      mobile_no: mobile ?? user.mobile_no,
      role_id: role ?? user.role_id,
      password: updatedPassword
    });

    // 🔗 Update branches (replace existing)
    let nextBranchIds = null;
    if (Array.isArray(branchId)) {
      nextBranchIds = normalizeIdArray(branchId) || [];
      await user.setBranches(nextBranchIds);
    }

    // 🔗 Update metrics (replace existing when provided)
    if (Array.isArray(metricIds)) {
      const branchIdsForMetrics =
        nextBranchIds ||
        (await user.getBranches({ attributes: ["id"] })).map((b) => b.id);
      const assignableMetricIds = await resolveAssignableMetricIds(
        branchIdsForMetrics,
        metricIds
      );
      await user.setMetrics(assignableMetricIds);
    }

    return user;

  } catch (error) {
    console.error("Update user error:", error);
    throw error;
  }
};

exports.getAllUsers = async (filters) => {
  const {
    search,
    status,
    page = 1,
    pageSize = 20
  } = filters;

  const whereClause = { isDeleted: 0 };

  if (search) {
    whereClause[Op.or] = [
      { first_name: { [Op.iLike]: `%${search}%` } },
      { middle_name: { [Op.iLike]: `%${search}%` } },
      { last_name: { [Op.iLike]: `%${search}%` } },
      { mobile_no: { [Op.iLike]: `%${search}%` } }
    ];
  }

  if (status !== undefined) {
    whereClause.status = status;
  }

  const offset = (page - 1) * pageSize;

  const { rows, count } = await User.findAndCountAll({
    where: whereClause,
    limit: pageSize,
    offset,
    distinct: true,
    order: [["createdAt", "DESC"]],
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
        through: { attributes: [] } // keep this to hide junction table
      },
      metricListInclude,
    ]
  });
  
  return {
    users: rows,
    pagination: {
      total: count,
      page,
      pageSize,
      totalPages: Math.ceil(count / pageSize)
    }
  };
};

exports.createBranchUsers = async () => {
  const branches = await Branch.findAll({
    where: { isDeleted: 0 },
  });

  const createdUsers = [];
  const failedUsers = [];

  for (const branch of branches) {
    try {
      const name = branch.name.trim();

      const email =
        name
          .toLowerCase()
          .replace(/\s+/g, "")
          .replace(/[^a-z0-9]/g, "") +
        "@rainbowhospitals.in";

      const payload = {
        name,
        email,
        mobile: "",
        regionId: branch.region_id,
        branchId: [branch.branch_id],
        role: 4,
      };

      const user = await exports.createUser(payload);

      createdUsers.push({
        branch: branch.name,
        email,
        userId: user.id,
      });

      console.log(`✅ Created user for ${branch.name}`);
    } catch (err) {
      failedUsers.push({
        branch: branch.name,
        error: err.message,
      });

      console.log(`❌ ${branch.name}: ${err.message}`);
    }
  }

  return {
    created: createdUsers.length,
    failed: failedUsers.length,
    createdUsers,
    failedUsers,
  };
};
exports.getUserById = async (id) => {
  return await User.findOne({
    where: { id, isDeleted: 0 },
    include: [
      {
        model: Branch,
        as: "branches",
        through: { attributes: [] },
      },
      metricListInclude,
    ],
  });
};

exports.deleteUsers = async (userIds = []) => {
  const ids = [...new Set(
    (Array.isArray(userIds) ? userIds : [userIds])
      .map((id) => Number(id))
      .filter((id) => Number.isInteger(id) && id > 0)
  )];

  if (!ids.length) {
    const err = new Error('No valid user ids provided');
    err.statusCode = 400;
    throw err;
  }

  const activeUsers = await User.findAll({
    where: { id: ids, isDeleted: 0 },
    attributes: ['id'],
  });
  const activeIds = activeUsers.map((user) => user.id);

  if (!activeIds.length) {
    return {
      requested: ids.length,
      deleted: 0,
      failed: ids.length,
      notFoundIds: ids,
    };
  }

  const [deletedCount] = await User.update(
    { isDeleted: 1, status: 0 },
    { where: { id: activeIds, isDeleted: 0 } }
  );

  const notFoundIds = ids.filter((id) => !activeIds.includes(id));

  return {
    requested: ids.length,
    deleted: deletedCount,
    failed: ids.length - deletedCount,
    notFoundIds,
  };
};

exports.deleteUser = async (userId) => {
  try {
    const result = await exports.deleteUsers([userId]);
    return result.deleted > 0 ? true : null;
  } catch (error) {
    console.error('Error deleting user:', error.message);
    throw error;
  }
};
