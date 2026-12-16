export { getStore } from "./services-core";
export { getEmailSender } from "./services-core";
export { getBudgetConfig } from "./services-core";
export { getSiteUrl } from "./services-core";
export { getConsultationUrl } from "./services-core";
export { getLlmProvider } from "./services-core";
export { newInternalId } from "./services-core";
export { newAuditAccessId } from "./services-core";
export { newPublicShareId } from "./services-core";
export { hashAccessId } from "./services-core";
export { resetServicesForTests } from "./services-core";

import * as core from "./services-core";

/** Default export kept for route ergonomics. */
const services = {
  getStore: core.getStore,
  getEmailSender: core.getEmailSender,
  getBudgetConfig: core.getBudgetConfig,
  getSiteUrl: core.getSiteUrl,
  getConsultationUrl: core.getConsultationUrl,
  getLlmProvider: core.getLlmProvider,
  newInternalId: core.newInternalId,
  newAuditAccessId: core.newAuditAccessId,
  newPublicShareId: core.newPublicShareId,
  hashAccessId: core.hashAccessId,
  resetServicesForTests: core.resetServicesForTests,
};

export default services;
