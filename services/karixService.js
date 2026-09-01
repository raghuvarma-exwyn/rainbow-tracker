const axios = require("axios");
require("dotenv").config();

const KARIX_BASE_URL = process.env.KARIX_BASE_URL;       // e.g. https://rcm.karix.io
const APP_ID = process.env.KARIX_APP_ID;
const APP_SECRET = process.env.KARIX_APP_SECRET;

// ---------------------------
// Generate Access Token
// ---------------------------
async function generateAccessToken() {
  try {
    const url = `https://rcmapi.instaalerts.zone/service/oauth/generateAccessToken`;

    const payload = {
      clientId: APP_ID,
      secretId: APP_SECRET
    };

    const headers = {
      "Content-Type": "application/json"
    };

    const response = await axios.post(url, payload, { headers });

    console.log("✅ Access Token:", response.data);

    return response.data.access_token;

  } catch (error) {
    console.error(
      "❌ Error generating access token:",
      error.response?.data || error.message
    );
    throw error;
  }
}

// ---------------------------
// Internal: Create Auth Header
// ---------------------------
async function getAuthHeaders() {
  const token = await generateAccessToken();
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

// ---------------------------
// Send Template WhatsApp Message
// ---------------------------
async function sendTemplateMessage({ to, templateName, language = "en", parameters = [] }) {
  try {
    const url = `${KARIX_BASE_URL}/v1/whatsapp/rcm/message/template`;

    const headers = await getAuthHeaders();

    const payload = {
      to: [to],
      templateName: templateName,
      languageCode: language,
      parameters: parameters,  // array of variables
    };

    const response = await axios.post(url, payload, { headers });

    console.log("📨 Template Message Sent:", response.data);
    return response.data;

  } catch (error) {
    console.error("❌ Error sending template message:", error.response?.data || error.message);
    throw error;
  }
}

// ---------------------------
// Send Plain Text WhatsApp Message
// ---------------------------
async function sendTextMessage({ to, message }) {
  try {
    const url = `${KARIX_BASE_URL}/v1/whatsapp/rcm/message/text`;

    const headers = await getAuthHeaders();

    const payload = {
      to: [to],
      content: message,
    };

    const response = await axios.post(url, payload, { headers });

    console.log("📨 Text Message Sent:", response.data);
    return response.data;

  } catch (error) {
    console.error("❌ Error sending text message:", error.response?.data || error.message);
    throw error;
  }
}

// ---------------------------
// Send Media Message
// ---------------------------
async function sendMediaMessage({ to, mediaUrl, caption }) {
  try {
    const url = `${KARIX_BASE_URL}/v1/whatsapp/rcm/message/media`;

    const headers = await getAuthHeaders();

    const payload = {
      to: [to],
      mediaUrl,
      caption,
    };

    const response = await axios.post(url, payload, { headers });

    console.log("📨 Media Message Sent:", response.data);
    return response.data;

  } catch (error) {
    console.error("❌ Error sending media message:", error.response?.data || error.message);
    throw error;
  }
}

// ---------------------------
// Send AUTO_TEMPLATE WhatsApp Message (WABA)
// ---------------------------
async function sendAutoTemplateMessage({
  to,
  from,
  senderName,
  text,
  custRef,
  messageTag,
  conversationId,
  webhookDnId = "1001"
}) {
  try {
    const url = `${KARIX_BASE_URL}/rcm/sendMessage`; // <-- from Postman docs
    const headers = await getAuthHeaders();
    const payload = {
      "message": {
        "channel": "WABA",
        "content": {
          "preview_url": false,
          "type": "TEMPLATE",
          "template": {
            "templateId": "book_appointment",
            "parameterValues": {
              "0": "Raghuvarma Rudroju",
              "1": "25/11/2025",
              "2": "05:00PM",
              "3": "Dr.Preetham Kumar",
              "4": "Banjarahills"
            },
            "headerTitle": "{{1}}"
          },
          "shorten_url": true
        },
        "recipient": {
          "to": to,
          "recipient_type": "individual",
          "reference": {
            "cust_ref": "Some Customer Ref",
            "messageTag1": "Message Tag Val1",
            "conversationId": "Some Optional Conversation ID"
          }
        },
        "sender": {
          "from": from
        },
        "preferences": {
          "webHookDNId": webhookDnId
        }
      },
      "metaData": {
        "version": "v1.0.9"
      }
    }
    const response = await axios.post(url, payload, { headers });

    console.log("📨 AUTO_TEMPLATE Message Sent:", response.data);
    return response.data;

  } catch (error) {
    console.error(
      "❌ Error sending AUTO_TEMPLATE message:",
      error.response?.data || error.message
    );
    throw error;
  }
}

async function  sendPhysicalAppointmentConfirmation({
  to,
  from,
  data,
  webhookDnId = "1001"
}) {
  try {
    const url = `${KARIX_BASE_URL}/rcm/sendMessage`;
    const headers = await getAuthHeaders();
    const payload = {
        "message": {
            "channel": "WABA",
            "content": {
                "preview_url": false,
                "type": "TEMPLATE",
                "template": {
                    "templateId": "book_appointment_physical",
                    "parameterValues": {
                        "0": "value1",
                        "1": "value2",
                        "2": "value3",
                        "3": "value4",
                        "4": "value5",
                        "5": "value6"
                    },
                    "headerTitle": "{{1}}"
                },
                "shorten_url": true
            },
            "recipient": {
                "to": to,
                "recipient_type": "individual",
                "reference": {
                    "cust_ref": "",
                    "messageTag1": "",
                    "conversationId": ""
                }
            },
            "sender": {
                "from": from
            },
            "preferences": {
                "webHookDNId": webhookDnId
            }
        },
        "metaData": {
            "version": "v1.0.9"
        }
    }
    const response = await axios.post(url, payload, { headers });

    console.log("📨 AUTO_TEMPLATE Message Sent:", response.data);
    return response.data;

  } catch (error) {
    console.error(
      "❌ Error sending AUTO_TEMPLATE message:",
      error.response?.data || error.message
    );
    throw error;
  }
}

async function sendShieldMessages({
  to,
  from,
  title,
  templateId,
  data,
  webhookDnId = "1001"
}) {
  try {
    console.log(to);
    const url = `${KARIX_BASE_URL}/rcm/sendMessage`; // <-- from Postman docs
    const headers = await getAuthHeaders();
    const payload = {
      "message": {
        "channel": "WABA",
        "content": {
          "preview_url": false,
          "type": "TEMPLATE",
          "template": {
            "templateId": templateId,
            "parameterValues": data,
            "headerTitle": title
          },
          "shorten_url": true
        },
        "recipient": {
          "to": to,
          "recipient_type": "individual",
          "reference": {
            "cust_ref": "Some Customer Ref",
            "messageTag1": "Message Tag Val1",
            "conversationId": "Some Optional Conversation ID"
          }
        },
        "sender": {
          "from": from
        },
        "preferences": {
          "webHookDNId": webhookDnId
        }
      },
      "metaData": {
        "version": "v1.0.9"
      }
    }
    console.log(payload);
    const response = await axios.post(url, payload, { headers });

    console.log("📨 AUTO_TEMPLATE Message Sent:", response.data);
    return response.data;

  } catch (error) {
    console.error(
      "❌ Error sending AUTO_TEMPLATE message:",
      error.response?.data || error.message
    );
  }
}
module.exports = {
  generateAccessToken,
  sendShieldMessages,
  sendTemplateMessage,
  sendTextMessage,
  sendMediaMessage,
  sendAutoTemplateMessage,
  sendPhysicalAppointmentConfirmation
};

