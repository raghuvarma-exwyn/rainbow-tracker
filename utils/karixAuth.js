const axios = require("axios");
require("dotenv").config();

const TOKEN_URL = "https://rcmapi.instaalerts.zone/service/oauth/generateAccessToken";

let cachedToken = null;
let tokenExpiry = 0;

async function getAuthHeaders() {
  const now = Date.now();

  if (cachedToken && now < tokenExpiry) {
    return {
      Authorization: `Bearer ${cachedToken}`,
      "Content-Type": "application/json"
    };
  }

  const response = await axios.post(
    TOKEN_URL,
    {
      clientId: process.env.KARIX_APP_ID,
      secretId: process.env.KARIX_APP_SECRET
    },
    { headers: { "Content-Type": "application/json" } }
  );

  cachedToken = response.data.access_token;
  tokenExpiry = now + (response.data.expires_in - 60) * 1000; // buffer

  return {
    Authorization: `Bearer ${cachedToken}`,
    "Content-Type": "application/json"
  };
}

module.exports = { getAuthHeaders };
