const axios = require("axios");
const https = require("https");
const { URL } = require("url");

const httpsAgent = new https.Agent({
  rejectUnauthorized: false
});

const HIS_DOMAINS = [
  "10.10.225.15:5005",
  "172.26.2.32:5005"
];

const httpClient = axios.create({
  timeout: 300000,
  headers: {
    "Content-Type": "application/json"
  },
  httpsAgent
});

httpClient.interceptors.response.use(
  response => response,
  error => {

    const requestUrl = error.config?.url;

    // If no URL, reject normally
    if (!requestUrl) {
      return Promise.reject(error);
    }

    let hostname = "";

    try {
      const parsedUrl = new URL(requestUrl);
      hostname = parsedUrl.host; // includes port
    } catch (e) {
      return Promise.reject(error);
    }

    // 🚫 If NOT HIS domain → return original error
    if (!HIS_DOMAINS.includes(hostname)) {
      return Promise.reject(error);
    }

    // ✅ Only apply custom handling for HIS domains
    let customError = {
      success: false,
      type: "UNKNOWN_ERROR",
      message: "Unexpected error while calling HIS"
    };

    if (error.code === "ECONNABORTED") {
      customError = {
        success: false,
        type: "TIMEOUT",
        message: "HIS server timeout. Please try again later."
      };
    } 
    else if (error.response) {
      const status = error.response.status;

      if (status >= 500) {
        customError = {
          success: false,
          type: "SERVER_ERROR",
          message: "HIS server error. Please try again later."
        };
      } else if (status === 404) {
        customError = {
          success: false,
          type: "NOT_FOUND",
          message: "HIS API endpoint not found."
        };
      } else if (status === 401 || status === 403) {
        customError = {
          success: false,
          type: "AUTH_ERROR",
          message: "HIS authentication failed."
        };
      } else {
        customError = {
          success: false,
          type: "CLIENT_ERROR",
          message:
            error.response.data?.message ||
            "Invalid request sent to HIS."
        };
      }
    } 
    else if (error.request) {
      customError = {
        success: false,
        type: "NETWORK_ERROR",
        message: "Unable to connect to HIS server."
      };
    }

    console.error("❌ HIS API Error:", {
      url: requestUrl,
      method: error.config?.method,
      error: customError
    });

    return Promise.reject(customError);
  }
);

module.exports = httpClient;
