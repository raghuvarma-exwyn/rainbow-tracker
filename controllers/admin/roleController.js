const roleService = require('../../services/admin/roleService');
const ROLE_UPLOAD_DIR = 'uploads/roles';
const fs = require('fs');
const path = require('path');


module.exports = {
    // ================= ADD ROLE =================
    async addRole(req, res) {
        try {

            const data = await roleService.addRole(req.body);

            return res.status(200).json({
                data,
                message: 'Role added successfully',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(500).json({
                message: err,
                status: 500,
                success: false,
            });
        }
    },

    // ================= LIST ROLES =================
    async getRoles(req, res) {
        try {
            const data = await roleService.getRoles();

            return res.status(200).json({
                data,
                message: 'Roles fetched successfully',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(404).json({
                message: err.message,
                status: 404,
                success: false,
            });
        }
    },

    async getPermissions(req, res) {
        try {
            const data = await roleService.getPermissions();

            return res.status(200).json({
                data,
                message: 'Roles fetched successfully',
                status: 200,
                success: true,
            });

        } catch (error) {
            return res.status(404).json({
                message: err.message,
                status: 404,
                success: false,
            });
        }
    },
    async addPermission(req, res) {
        try {
            const { module, actions } = req.body;
    
            if (!module || !actions?.length) {
                return res.status(400).json({
                    message: "Module and actions are required",
                    success: false,
                });
            }
    
            const permissions = actions.map((action) => ({
                module,
                action,
                status:  1,
                createdby: req.user.name,
            }));
    
            const data = await roleService.createModule(permissions);
    
            return res.status(200).json({
                data,
                message: "Permission module created successfully",
                status: 200,
                success: true,
            });
        } catch (error) {
            return res.status(500).json({
                message: error,
                status: 500,
                success: false,
            });
        }
    },

    // ================= GET ROLE BY ID =================
    async getRoleById(req, res) {
        try {
            const roleId = req.params.id;
            const data = await roleService.getRoleById(roleId);

            if (!data) {
                return res.status(404).json({
                    message: 'Role not found',
                    status: 404,
                    success: false,
                });
            }

            return res.status(200).json({
                data,
                message: 'Role found',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(500).json({
                message: err.message,
                status: 500,
                success: false,
            });
        }
    },

    // ================= UPDATE ROLE =================
    async updateRole(req, res) {
        try {
            const roleId = req.params.id;

            // 1️⃣ Get existing role (to know old images)
            const existingRole = await roleService.getRoleById(roleId);

            if (!existingRole) {
                return res.status(404).json({
                    message: 'Role not found',
                    status: 404,
                    success: false,
                });
            }


            // 4️⃣ Update DB
            const data = await roleService.updateRole(roleId, req.body);

            return res.status(200).json({
                data,
                message: 'Role updated successfully',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(500).json({
                message: err.message,
                status: 500,
                success: false,
            });
        }
    },


    // ================= DELETE ROLE =================
    async deleteRole(req, res) {
        try {
            const roleId = req.params.id;

            await roleService.deleteRole(roleId);

            return res.status(200).json({
                data: [],
                message: 'Role deleted successfully',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(500).json({
                message: err.message,
                status: 500,
                success: false,
            });
        }
    },
};
