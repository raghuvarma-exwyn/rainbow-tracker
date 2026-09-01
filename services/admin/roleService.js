const { roles: Role, permissions: Permission } = require('../../models');

// ================= ADD ROLE =================
exports.addRole = async (payload) => {
    try {
        const newRole = await Role.create({
            role_name: payload.role_name,
            description: payload.description,
            status: payload.status ?? 1,
            isShow : 1,
            createdby: '',
        });

        // ✅ Assign permissions
        if (payload.permission_ids && payload.permission_ids.length > 0) {
            await newRole.setPermissions(payload.permission_ids);
        }

        return await Role.findOne({
            where: { id: newRole.id },
            include: [{
                model: Permission,
                as: 'permissions',
                attributes: ['id', 'module', 'action']
            }]
        });

    } catch (error) {
        console.error('Error creating role:', error.message);
        throw error;
    }
};

// ================= GET ALL ROLES =================
exports.getRoles = async () => {
    try {
        const roles = await Role.findAll({
            attributes: [
                'id',
                'role_name',
                'description',
                'status',
                'createdAt',
            ],
            where: {
                isDeleted: 0,
                isShow : 1
            },
            include: [{
                model: Permission,
                as: 'permissions',
                attributes: ['id', 'module', 'action'],
                through: { attributes: [] }
            }],
            order: [['createdAt', 'DESC']],
        });
        
        return roles;
    } catch (error) {
        console.error('Error fetching roles:', error.message);
        throw error;
    }
};
// ================= GET PERMISSIONS =================
exports.getPermissions = async () => {
  try {
    const permissions = await Permission.findAll({
      attributes: ['id', 'module', 'action'],
      order: [
        ['module', 'ASC'],
        ['action', 'ASC']
      ]
    });

    return permissions;

  } catch (error) {
    console.error('Error fetching permissions:', error.message);
    throw error;
  }
};

exports.createModule = async (permissions) => {
    try {
        const createdPermissions = await Permission.bulkCreate(
            permissions,
            { returning: true }
        );
    
        return createdPermissions;
    
      } catch (error) {
        console.error('Error fetching permissions:', error.message);
        throw error;
      }
    
};
// ================= GET ROLE BY ID =================
exports.getRoleById = async (roleId) => {
    try {
        const role = await Role.findOne({
            where: { id: roleId },
            include: [{
                model: Permission,
                as: 'permissions',
                attributes: ['id', 'module', 'action'],
                through: { attributes: [] }
            }]
        });

        return role;
    } catch (error) {
        console.error('Error fetching role by id:', error.message);
        throw error;
    }
};

// ================= UPDATE ROLE =================
exports.updateRole = async (roleId, payload) => {
    try {
        await Role.update(
            payload,
            {
                where: { id: roleId },
            }
        );

        const role = await Role.findOne({ where: { id: roleId } });

        // ✅ Update permissions
        if (payload.permission_ids) {
            await role.setPermissions(payload.permission_ids);
        }

        return await Role.findOne({
            where: { id: roleId },
            include: [{
                model: Permission,
                as: 'permissions',
                attributes: ['id', 'module', 'action']
            }]
        });

    } catch (error) {
        console.error('Error updating role:', error.message);
        throw error;
    }
};

// ================= DELETE ROLE =================
exports.deleteRole = async (roleId) => {
    try {
        await Role.update(
            { isDeleted: 1 },
            { where: { id: roleId } }
        );

        return true;
    } catch (error) {
        console.error('Error deleting role:', error.message);
        throw error;
    }
};
