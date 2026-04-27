import ApolloService from "./apollo.service.js";
import GSuiteService from "./g.suite.service.js";
import MailService from "./mail.service.js";
import OutlookService from "./outlook.service.js";
import ValidEmailService from "./validemail.service.js";
import VoiceCallService from "./voiceCall.service.js";

async function getIntegration(provider, accessId) {
  if (!provider) throw new Error("Provider is required");
  switch (provider) {
    // comms
    case "gmail":
      return await MailService.create(accessId);

    case "apollo":
      return await ApolloService.create(accessId);

    case "outlook":
      return await OutlookService.create(accessId);
    case "gsuite":
      return await GSuiteService.create();
    case "validemail":
      return await ValidEmailService.create(accessId);
    case "voicecall":
      return await VoiceCallService.create(accessId);
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}

export { getIntegration };
