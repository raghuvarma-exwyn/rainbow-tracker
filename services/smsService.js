const axios = require("axios");

const SMS_URL = "https://sms.sendmsg.in/datasend";

async function sendOtpSMS(mobile, otp) {
    try {

        const payload = {
            allowunicode: false,
            smstosend: [
                {
                    to: `91${mobile}`,
                    from: process.env.SMS_SENDER_ID,
                    smstext: `Dear user , Welcome to Rainbow Children's Hospital and Birthright. Your OTP for verifying your number is ${otp}. Team Rainbow`
                    
                }
            ]
        };

        const headers = {
            Authorization:
                "Basic " +
                Buffer.from(
                    `${process.env.SMS_USERNAME}:${process.env.SMS_PASSWORD}`
                ).toString("base64"),
            "Content-Type": "application/json"
        };

        const response = await axios.post(SMS_URL, payload, { headers });
        console.log(response);
        return response.data;

    } catch (error) {
        console.error(error);
        throw new Error("Failed to send OTP SMS");
    }
}

module.exports = {
    sendOtpSMS
};