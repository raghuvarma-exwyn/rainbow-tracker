const axios = require("axios");
const { getAuthHeaders } = require("../utils/karixAuth");

async function sendWhatsappTemplate({
    to,
    from,
    templateId,
    headerTitle,
    parameters,
    webhookDnId = "1001",
    conversationId = ""
}) {
    console.log(from);
    try {
        const url = `${process.env.KARIX_BASE_URL}/rcm/sendMessage`;
        const headers = await getAuthHeaders();

        const payload = {
            message: {
                channel: "WABA",
                content: {
                    preview_url: false,
                    type: "TEMPLATE",
                    template: {
                        templateId,
                        parameterValues: parameters,
                        headerTitle
                    },
                    shorten_url: true
                },
                recipient: {
                    to,
                    recipient_type: "individual",
                    reference: {
                        cust_ref: "Appointment",
                        conversationId
                    }
                },
                sender: { from },
                preferences: {
                    webHookDNId: webhookDnId
                }
            },
            metaData: { version: "v1.0.9" }
        };

        const response = await axios.post(url, payload, { headers });
        console.log(response);
        return response.data;

    } catch (error) {
        console.error(
            "❌ WhatsApp send failed:",
            error.response?.data || error.message
        );
        throw error;
    }
};
async function sendWhatsappOTP({
    to,
    from,
    templateId,
    otp,
    webhookDnId = "1001",
    conversationId = ""
}) {
    try {
        const url = `${process.env.KARIX_BASE_URL}/rcm/sendMessage`;
        const headers = await getAuthHeaders();
        // 📱 Format mobile number
        let formattedNumber = to.toString().replace(/\D/g, "");
        if (!formattedNumber.startsWith("91")) {
            formattedNumber = `91${formattedNumber}`;
        }
        const payload = {
            message: {
                channel: "WABA",
                content: {
                    preview_url: false,
                    type: "MEDIA_TEMPLATE",
                    mediaTemplate: {
                        templateId: templateId,
                        bodyParameterValues: {
                            "0": otp
                        },
                        buttons: {
                            actions: [
                                {
                                    "index": "0",
                                    "payload": otp,
                                    "type": "url"
                                }
                            ]
                        }
                    },
                    shorten_url: true
                },
                recipient: {
                    to: formattedNumber,
                    recipient_type: "individual",
                    reference: {
                        cust_ref: "Some Customer Ref",
                        messageTag1: "Message Tag Val1",
                        conversationId: "Some Optional Conversation ID"
                    }
                },
                sender: {
                    from: from
                },
                preferences: {
                    webHookDNId: "1001"
                }
            },
            metaData: {
                version: "v1.0.9"
            }
        }
        console.log("📤 Sending WhatsApp OTP:", JSON.stringify(payload, null, 2));
        const response = await axios.post(url, payload, {
            headers
        });
        console.log("✅ OTP Sent:", response.data);
        return response.data;
    } catch (error) {
        console.error("❌ WhatsApp OTP send failed:", error.response?.data || error.message);
        throw error;
    }
};

module.exports = {
    sendWhatsappTemplate,
    sendWhatsappOTP
};
