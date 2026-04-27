import axios from "axios";
import { processEncryption } from "../../utils/common.js";
import { services } from "../../utils/dbRegistry.util.js";
import { ResponseHandler } from "../../utils/wrappers/responseWrapper.util.js";

class VoiceCallService {
  constructor(accessRecord, integrationRecord) {
    this.accessRecord = accessRecord;
    this.integrationRecord = integrationRecord;
  }

  /**
   * Factory method to create a VoiceCallService instance
   * @param {string|number} userUiid - The UIID of the user initiating the call
   * @returns {Promise<VoiceCallService>}
   */
  static async create(userUiid) {
    const IntegrationAccess = services["Integrationaccess"].service;
    const IntegrationBs = services["Integrationbs"].service;

    // Step 1: Find the UVCPBX Integration (category 1, type 3)
    const integrationBsRecord = await IntegrationBs.findOne(
      { category: 1, type: 3, status: 1 },
      null,
      {},
      false,
      null,
      21,
      "IntegrationBs",
      true
    );

    if (!integrationBsRecord) {
      throw ResponseHandler.error(22, 404, "VOIP Integration (UVCPBX) not found or inactive");
    }

    const integrationId = integrationBsRecord.uiid;

    // Step 2: Find IntegrationAccess for the user
    const accessRecord = await IntegrationAccess.findOne(
      {
        integrationId: integrationId,
        $or: [
          { userId: Number(userUiid) },
          { "userId.uiid": Number(userUiid) }
        ],
        status: 1
      },
      null,
      {},
      false,
      null,
      10,
      "IntegrationAccess",
      true
    );

    if (!accessRecord) {
      throw ResponseHandler.error(22, 404, "No active VOIP configuration found for this user");
    }

    // Step 3: Authorization Check
    const { uiid: accessUiid } = accessRecord;
    const isAuthorized = integrationBsRecord.accessIds && integrationBsRecord.accessIds.includes(accessUiid);
    if (!isAuthorized) {
      throw ResponseHandler.error(401, 401, "User not authorized for this integration");
    }

    return new VoiceCallService(accessRecord, integrationBsRecord);
  }

  /**
   * Initiate a Click-to-Call
   * @param {Object} params - { candidateNumber }
   * @returns {Promise<Object>} - API Response
   */
  async initiateCall({ candidateNumber }) {
    const { extension } = this.accessRecord.accessConfig || {};
    let bearerToken = this.integrationRecord.bearerToken;

    if (!extension) {
      throw ResponseHandler.error(21, 400, "Extension not found in user configuration");
    }

    if (!bearerToken) {
      throw ResponseHandler.error(21, 400, "Bearer token not found in integration");
    }

    // Decrypt token if encrypted
    if (bearerToken.startsWith("U2FsdGVkX1")) {
      const decrypted = await processEncryption(bearerToken, "decrypt");
      if (decrypted) {
        bearerToken = decrypted;
      }
    }

    try {
      const formattedPhone = candidateNumber.startsWith("+") ? candidateNumber : `+${candidateNumber}`;

      console.log("Initiating UVCPBX Call via Service:", {
        extension: extension,
        phone: formattedPhone,
      });

      const response = await axios.post(
        "https://cvpl.uvcpbx.in/uvc-pbx/click2call.php",
        {
          extension: String(extension),
          phone: String(formattedPhone),
        },
        {
          headers: {
            Authorization: `${bearerToken}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (response.data && response.data.status === "success") {
        return response.data;
      } else {
        console.error("UVCPBX API Error Response:", response.data);
        throw ResponseHandler.error(21, 400, response.data.message || "Failed to initiate call");
      }
    } catch (error) {
      if (error.sm) throw error; // Already formatted error

      console.error("External API Call Failed:", error.response?.data || error.message);
      const statusCode = error.response?.status || 500;
      const errorMessage = error.response?.data?.message || "Internal server error during call initiation";
      throw ResponseHandler.error(8, statusCode, errorMessage);
    }
  }
}

export default VoiceCallService;
