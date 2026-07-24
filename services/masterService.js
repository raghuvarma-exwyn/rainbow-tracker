const httpClient = require('../utils/httpClient');
const { STG_CMS_URL, HIS_URL } = require('../config/config');
const { categories: Category, specialities: Speciality, regions: Region, branches: Branch, organisations: Organisation, doctors: Doctor, doctor_categories: DoctorCategory, doctor_specialities: DoctorSpeciality, doctor_branches: DoctorBranch } = require('../models');


// 🔹 Sync All in Sequence
const syncAll = async () => {
    try {
        const regions = await syncRegions();
        const branches = await syncBranches();
        const coes = await syncCOEs();
        const specialities = await syncSpecialities();
        const doctors = await syncDoctors();
        const organisations = await syncOrganisations();
        // Return result summary
        return {
            success: true,
            message: "All data synced successfully.",
            counts: {
                organisations: organisations.length,
                regions: regions.length,
                branches: branches.length,
                coes: coes.length,
                specialities: specialities.length,
                doctors: doctors.length
            }
        };
    } catch (error) {
        console.error("❌ Error during full sync:", error.message);
        return {
            success: false,
            message: "Sync failed",
            error: error.message
        };
    }
};

// 🔹 Generic upsert utility
const bulkUpsert = async (Model, items, uniqueKey, transformFn) => {
    for (const item of items) {
        await Model.upsert(transformFn(item));
    }
};

// 🔹 Sync COEs
const syncCOEs = async () => {
    try {
        await Category.update({ isDeleted: 1 }, { where: {} });
        const { data } = await httpClient.get(`${STG_CMS_URL}/v1/getAllCoes`);
        const coes = data?.coes || [];
        await bulkUpsert(Category, coes, 'coe_id', item => ({
            coe_id: item.coe_id,
            name: item.name,
            banner_desktop_image: item.banner_desktop_image,
            banner_mobile_image: item.banner_mobile_image,
            description: item.description,
            UID: item.UID,
            isDeleted: 0,
            createdby: 'system'
        }));

        return await Category.findAll({ where: { isDeleted: 0 } });
    } catch (error) {
        console.error("Error syncing COEs:", error.message);
        throw error;
    }
};

// 🔹 Sync Specialities
const syncSpecialities = async () => {
    try {
        const categories = await Category.findAll();

        for (const category of categories) {
            const { data } = await httpClient.get(
                `https://www.rainbowhospitals.in/api/getSpecialityByCOE/${category.coe_id}`
            );

            const specialities = data || [];

            for (const item of specialities) {
                const extension = 'png';

                const specialityData = {
                    coe_id: category.coe_id,
                    createdby: 'system',
                    category_id: category.id,
                    speciality_id: item.id,
                    speciality_name: item.speciality_name,
                    slug: item.slug,
                    icon_image: `uploads/specialities/${item.slug}.${extension}`
                };

                const existingSpeciality = await Speciality.findOne({
                    where: { speciality_id: item.id }
                });

                if (existingSpeciality) {
                    await existingSpeciality.update({
                        isDeleted: 0
                    });
                } else {
                    await Speciality.create({
                        ...specialityData,
                        isDeleted: 0
                    });
                }
            }
        }

        return await Speciality.findAll({
            include: [{ model: Category, as: 'category' }]
        });

    } catch (error) {
        console.error("Error syncing Specialities:", error.message);
        throw error;
    }
};


// 🔹 Sync Regions
const syncRegions = async () => {
    try {
        await Region.update({ isDeleted: 1 }, { where: {} });

        const { data } = await httpClient.get(
            `${STG_CMS_URL}/v1/getRegions`
        );

        const regions = data?.region || [];

        const existingRegions = await Region.findAll({
            attributes: ["id", "region_id"],
        });

        const regionMap = new Map(
            existingRegions.map(region => [region.region_id, region])
        );

        for (const item of regions) {
            const payload = {
                ...item,
                isDeleted: 0,
                createdby: "system",
            };

            const existing = regionMap.get(item.region_id);

            if (existing) {
                await Region.update({
                    isDeleted: 0
                }, {
                    where: {
                        region_id: item.region_id,
                    },
                });
            } else {
                await Region.create(payload);
            }
        }

        return await Region.findAll({
            where: { isDeleted: 0 },
            include: [
                {
                    model: Branch,
                    as: "branches",
                },
            ],
        });
    } catch (error) {
        console.error("Error syncing Regions:", error.message);
        throw error;
    }
};

// 🔹 Sync Branches
const syncBranches = async () => {
    try {
        await Branch.update({ isDeleted: 1 }, { where: {} });

        const regions = await Region.findAll();

        for (const region of regions) {
            const { data } = await httpClient.get(
                `${STG_CMS_URL}/v1/getBranchesByRegionId/${region.region_id}`
            );

            const branches = data?.branches || [];

            for (const item of branches) {
                const payload = {
                    ...item,
                    rid: region.id,
                    region_id: item.region_id,
                    branch_id: item.id,
                    isDeleted: 0,
                    createdby: "system",
                };

                const existingBranch = await Branch.findOne({
                    where: { branch_id: item.id },
                });

                if (existingBranch) {
                    payload.branch_type = existingBranch.branch_type;
                    await existingBranch.update(payload);
                } else {
                    payload.branch_type = 'Hospital';
                    await Branch.create(payload);
                }
            }
        }

        return await Branch.findAll({
            where: { isDeleted: 0 },
            include: [
                {
                    model: Region,
                    as: "region",
                    attributes: ["region_id", "name"],
                },
                {
                    model: Organisation,
                    as: "organisation",
                    attributes: ["code", "organisationid", "city", "name"],
                },
            ],
        });
    } catch (error) {
        console.error("Error syncing Branches:", error);
        throw error;
    }
};

// 🔹 Sync Organisations
const syncOrganisations = async () => {
    try {
        await Organisation.update({ isDeleted: 1 }, { where: {} });
        const { data } = await httpClient.post(`${HIS_URL}/GetOrganisation`, {});
        const organisations = data || [];

        await bulkUpsert(Organisation, organisations, 'organisationid', item => ({
            code: item.Code,
            name: item.Name,
            organisationid: item.Organisationid ? item.Organisationid : null,
            city: item.City,
            description: item.description,
            isDeleted: 0,
            createdby: 'system'
        }));

        return await Organisation.findAll({ where: { isDeleted: 0 } });
    } catch (error) {
        console.error("Error syncing Organisations:", error);
        throw error;
    }
};

// 🔹 Doctor Helpers (Generic Association Sync)
const syncDoctorAssociations = async ({ item, doctor, model, key, column, getIdFn }) => {
    const incomingIds = item[key]?.map(obj => obj.id) || [];
    const existing = await model.findAll({ where: { doctor_id: item.id } });
    const existingIds = existing.map(row => row[column]);

    const toDelete = existingIds.filter(id => !incomingIds.includes(id));
    const toAdd = incomingIds.filter(id => !existingIds.includes(id));

    if (toDelete.length) {
        await model.destroy({
            where: {
                doctor_id: doctor.doctor_id,   // IMPORTANT: match what you insert with
                [column]: toDelete
            }
        });
    }

    for (const data of item[key] || []) {
        if (!existingIds.includes(data.id)) {
            const ref = await getIdFn(data.id);
            if (ref) {
                await model.create({
                    doctor_id: doctor.doctor_id,
                    did: doctor.id,
                    [key[0] + 'id']: ref.id, // bid/sid/cid
                    [column]: data.id,
                    UID: data.UID,
                    createdby: 'system'
                });
            }
        }
    }
};

// 🔹 Sync Doctors
const syncDoctors = async () => {
    try {
        await Doctor.update({ isDeleted: 1 }, { where: {} });
        const { data } = await httpClient.get(`${STG_CMS_URL}/v1/allDoctors`);
        const doctors = data?.doctors || [];

        for (const item of doctors) {

            const payload = {
                doctor_id: item.id,
                name: item.name,
                email: item.email,
                designation: item.designation,
                qualification: item.qualification,
                experience: item.experience,
                short_info: item.short_info,
                long_info: item.long_info,
                publications: item.publications,
                small_image: item.small_image,
                large_image: item.large_image,
                doctor_UID: item.doctor_UID,
                new_doctor_UID: item.new_doctor_UID,
                languages: item.languages,
                order_number: item.order_number,
                physical_consultation_fee: item.physical_consultation_fee,
                video_consultation_fee: item.video_consultation_fee,
                canonical: item.canonical,
                position: item.position,
                faq_practice: item.faq_practice,
                faq_appointment: item.faq_appointment,
                faq_education: item.faq_education,
                faq_specialized: item.faq_specialized,
                faq_experience: item.faq_experience,
                faq_services: item.faq_services,
                pay_now: item.pay_now,
                pay_hospital: item.pay_hospital,
                show_pc_fee: item.show_pc_fee,
                notice: item.notice,
                available_time: item.available_time,
                status: 1,
                isAdhocActive: 0,
                isDeleted: 0,
                createdby: 'system'
            };
            if (item.new_doctor_UID == null || item.new_doctor_UID === 'null') {
                payload.isDeleted = 1;
            }
            const existing = await Doctor.findOne({ where: { doctor_id: item.id } });
            if(existing){
                payload.isAdhocActive = existing.isAdhocActive;
            }
            const doctor = existing
                ? (await Doctor.update(payload, { where: { doctor_id: item.id } }), existing)
                : await Doctor.create(payload);

            await syncDoctorAssociations({ item, doctor, model: DoctorCategory, key: 'coe_data', column: 'coe_id', getIdFn: id => Category.findOne({ where: { coe_id: id } }) });
            await syncDoctorAssociations({ item, doctor, model: DoctorSpeciality, key: 'speciality_data', column: 'speciality_id', getIdFn: id => Speciality.findOne({ where: { speciality_id: id } }) });
            await syncDoctorAssociations({ item, doctor, model: DoctorBranch, key: 'branches_data', column: 'branch_id', getIdFn: id => Branch.findOne({ where: { branch_id: id } }) });

        }

        return await Doctor.findAll({
            where: { isDeleted: 0 },
            include: [
                {
                    model: DoctorCategory,
                    as: 'doctor_categories',
                    attributes: ['id'],
                    include: [{ model: Category, as: 'category', attributes: ['id', 'name'] }]
                },
                {
                    model: DoctorSpeciality,
                    as: 'doctor_specialities',
                    attributes: ['id'],
                    include: [{ model: Speciality, as: 'speciality', attributes: ['id', 'name'] }]
                },
                {
                    model: DoctorBranch,
                    as: 'doctor_branches',
                    attributes: ['id'],
                    include: [{ model: Branch, as: 'branch', attributes: ['id', 'name'] }]
                }
            ]
        });
    } catch (error) {
        console.error("Error syncing Doctors:", error.message);
        throw error;
    }
};

module.exports = {
    syncCOEs,
    syncSpecialities,
    syncRegions,
    syncBranches,
    syncDoctors,
    syncOrganisations,
    syncAll
};
