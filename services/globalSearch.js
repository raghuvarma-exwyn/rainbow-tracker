const httpClient = require('../utils/httpClient');
const { STG_CMS_URL, CMS_URL } = require('../config/config');
const { Op } = require('sequelize');
const Category = require('../models').categories;
const Speciality = require('../models').specialities;
const Region = require('../models').regions;
const Branch = require('../models').branches;
const Doctor = require('../models').doctors;

const DoctorCategory = require('../models').doctor_categories;
const DoctorSpeciality = require('../models').doctor_specialities;
const DoctorBranch = require('../models').doctor_branches;
// 🔹 Sync Categories
const globalSearch = async (searchQuery, region_id, branch_id) => {
    try {
        const whereClause = { isDeleted: 0 };
        const query = searchQuery.trim();
        // 🚫 Return empty array if query is blank
        if (!query) {
            return [];
        }
        // 🔍 Search Doctors by name, designation, or qualification
        const doctors = await Doctor.findAll({
            where: {
                [Op.or]: [
                    { name: { [Op.iLike]: `%${query}%` } },
                    { designation: { [Op.iLike]: `%${query}%` } },
                    { qualification: { [Op.iLike]: `%${query}%` } }
                ],
                isDeleted: 0
            },
            include: [
                {
                    model: DoctorBranch,
                    as: 'doctor_branches',
                    ...(branch_id && { where: { branch_id }, required: true }),
                    include: [
                        {
                            model: Branch,
                            as: 'branch',
                            attributes: ['id', 'name'],
                        },
                    ]
                }
            ],
            attributes: ['id', 'name']
        });

        // 🔍 Search Specialities by name
        const specialities = await Speciality.findAll({
            where: {
                name: { [Op.iLike]: `%${query}%` },
                isDeleted: 0
            },
            attributes: ['id', 'name']
        });

        // 🔍 Search Branches by name or address
        const branches = await Branch.findAll({
            where: {
                [Op.or]: [
                    { name: { [Op.iLike]: `%${query}%` } },
                    { address: { [Op.iLike]: `%${query}%` } }
                ],
                isDeleted: 0
            },
            attributes: ['id', 'name']
        });
        // 🌀 Merge all with type
        const mergedResults = [
            ...doctors.map(d => ({ id: d.id, name: d.name, type: 'doctor' })),
            ...specialities.map(s => ({ id: s.id, name: s.name, type: 'speciality' })),
            ...branches.map(b => ({ id: b.id, name: b.name, type: 'branch' }))
        ];
        return mergedResults
    } catch (error) {
        console.error("Error creating global setting:", error.message);
        throw error;
    }
}
// ✅ Common exports
module.exports = {
    globalSearch
}