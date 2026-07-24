const { feedbacks: Feedback, users: User } = require("../models");

exports.submitFeedback = async (payload) => {

    const {
        mobile_no,
        name,
        rating,
        comments,
        screen_name,
        app_version,
        ip_address,
        browser,
        os,
        device_type,
        timezone,
        screen_resolution,
        createdby
    } = payload;

    // 🔒 validation
    if (!rating || rating < 1 || rating > 5) {
        throw new Error("Rating must be between 1 and 5");
    }

    if (!mobile_no) {
        throw new Error("Mobile number is required");
    }

    // 📱 Clean mobile number
    const formattedMobile = mobile_no.toString().replace(/\D/g, "");

    // 👤 Get user by mobile number
    const user = await User.findOne({
        where: {
            mobile_no: formattedMobile
        }
    });

    // 🎯 feedback type logic
    const feedback_type =
        rating <= 3
            ? "NEGATIVE"
            : "POSITIVE";

    // 💾 save feedback with user + device data
    const feedback = await Feedback.create({

        user_id: user?.id || null,
        mobile_no: formattedMobile,
        // Prefer DB user name
        name: user?.name || name || null,
        rating,
        comments,
        feedback_type,
        screen_name,
        // 📲 Device info from user/device
        app_version: app_version || user?.app_version || null,
        ip_address:ip_address || user?.ip_address || null,
        browser:browser || user?.browser || null,
        os:os || user?.os || null,
        device_type:device_type || user?.device_type || null,
        timezone:timezone || user?.timezone || null,
        screen_resolution: screen_resolution || user?.screen_resolution || null,
        createdby: createdby || "mobile_app"
    });

    // 🎯 Dynamic response message
    const message = rating <= 3 ? "Thank you for your feedback. We’re sorry your experience wasn’t great. Our team will work on improving it." : "Thank you for your feedback! We’re glad you had a good experience.";

    return {
        feedback,
        user,
        message
    };
};