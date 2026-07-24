const userService = require('../../services/admin/userService');

module.exports = {
    // ================= CREATE USER =================
    async createUser(req, res) {
        try {
            const data = await userService.createUser(req.body);
            return res.status(200).json({
                data,
                message: 'User created successfully',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(200).json({
                data: [],
                message: err.message,
                status: 500,
                success: false,
            });
        }
    },
    // ================= UPDATE USER =================
        async updateUser(req, res) {
            try {
                const userId = req.params.id;
    
                // 1️⃣ Get existing user (to know old images)
                const existingUser = await userService.getUserById(userId);
    
                if (!existingUser) {
                    return res.status(404).json({
                        message: 'User not found',
                        status: 404,
                        success: false,
                    });
                }
    
    
                // 4️⃣ Update DB
                const data = await userService.updateUser(userId, req.body);
    
                return res.status(200).json({
                    data,
                    message: 'User updated successfully',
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
    // ================= LIST USERS =================
    async getUsers(req, res) {
        try {
            const data = await userService.getAllUsers(req.query);
            return res.status(200).json({
                data,
                message: 'Users fetched successfully',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(500).json({
                data: [],
                message: err.message,
                status: 500,
                success: false,
            });
        }
    },
    // ================= GET USER BY ID =================
    async getUserById(req, res) {
        try {
            const data = await userService.getUserById(req.params.id);

            if (!data) {
                return res.status(404).json({
                    data: [],
                    message: 'User not found',
                    status: 404,
                    success: false,
                });
            }

            return res.status(200).json({
                data,
                message: 'User fetched successfully',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(500).json({
                data: [],
                message: err.message,
                status: 500,
                success: false,
            });
        }
    },

    // ================= SOFT DELETE USER =================
    async deleteUser(req, res) {
        try {
            const deleted = await userService.deleteUser(req.params.id);

            if (!deleted) {
                return res.status(404).json({
                    data: [],
                    message: 'User not found',
                    status: 404,
                    success: false,
                });
            }

            return res.status(200).json({
                data: [],
                message: 'User deleted successfully',
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(500).json({
                data: [],
                message: err.message,
                status: 500,
                success: false,
            });
        }
    },

    async deleteUsers(req, res) {
        try {
            const ids = req.body?.ids;

            if (!Array.isArray(ids) || !ids.length) {
                return res.status(400).json({
                    data: [],
                    message: 'ids array is required',
                    status: 400,
                    success: false,
                });
            }

            const result = await userService.deleteUsers(ids);

            if (result.deleted === 0) {
                return res.status(404).json({
                    data: result,
                    message: 'No users found to delete',
                    status: 404,
                    success: false,
                });
            }

            return res.status(200).json({
                data: result,
                message: `${result.deleted} user${result.deleted !== 1 ? 's' : ''} deleted successfully`,
                status: 200,
                success: true,
            });
        } catch (err) {
            return res.status(err.statusCode || 500).json({
                data: [],
                message: err.message,
                status: err.statusCode || 500,
                success: false,
            });
        }
    }
};
