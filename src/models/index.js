import { ClientModel } from "./client.model.js";
import { ContactModel } from "./contact.model.js";
import { ContactEmailLogModel } from "./logging/contactEmailLog.model.js";
import { CounterModel } from "./counter.model.js";
import { EmployeeModel } from "./employee.model.js";
import { InvoiceModel } from "./invoice.model.js";
import { PayrollModel } from "./payroll.model.js";
import { TimeSheetModel } from "./timesheet.model.js";
import { VendorModel } from "./vendor.model.js";
// import { WorkAuthModel } from "./workAuth.model.js"; // // (Deprecated-220525)
//import { PlacementModel } from "./placement.model.js";
import { DocumentModel } from "./document.model.js";
import { NotificationLogModel } from "./logging/notificationLog.model.js";
import { ErrorLogModel } from "./logging/errorLog.model.js";
import {
  LcaModel,
  H1BModel,
  VisaModel,
  JobNAdvModel,
} from "./immigration/index.js";
import { ActivityLogModel } from "./logging/activityLog.model.js";
import { PaymentModel } from "./payment.model.js";
import { AccountsPayableModel } from "./accountPayable.model.js";
import { EmpTaxformModel } from "./employee_related/taxForm.model.js";
import { CandidateModel } from "./Candidates/candidate.model.js";
import { JobModel } from "./Jobs/jobs.model.js";
import { CompanyModal } from "./Companies/companies.js";
import { SubmissionModel } from "./Candidates/submission.model.js";
import { InterviewModel } from "./Candidates/interview.model.js";
import { PlacementModel } from "./Candidates/placement.model.js";
import {
  EmpPayConfigModel,
  // EmpAdvancePayModel, // // (Deprecated - 040625)
  EmpAdjustmentModel,
  EmpDeductionModel,
  // EmpMiscPayModel, // // (Deprecated - 040625)
  EmpOtherPayModel,
  EmpPrevPayModel,
  EmpBonusPayModel,
} from "./employee_related/paymentConfig.model.js";
import { SalaryProfileModel } from "./salaryProfile.model.js";
import { ReconciliationModel } from "./payroll_related/reconciliation.model.js";
import { UserRefModel } from "./refs.model.js";
import { TemplateModel } from "./catalogs/template.model.js";
import { EmailLogModel } from "./logging/index.js";
import { SkillsModel } from "./skills.model.js";
import { HotlistModel } from "./hotlist.model.js";
import { CandidatePlatformCredentialModel } from "./Candidates/CandidatePlatformCredentials.model.js";
import { IntegrationBsModel } from "./integrationBs.model.js";
import { IntegrationAccessModel } from "./integrationAccess.model.js";
import { ReportModel } from "./reports.model.js";
import { CandidatePlatformQuestionAnswerModel } from "./Candidates/CandidatePlatformQuestionAnswer.model.js";
import { EmailAccountModel } from "./emailAccount.model.js";
import {AuthTokenModel} from "./authToken.model.js"

export {
  ClientModel,
  ContactModel,
  ContactEmailLogModel,
  CounterModel,
  EmployeeModel,
  InvoiceModel,
  PayrollModel,
  TimeSheetModel,
  VendorModel,
  // WorkAuthModel, // // (Deprecated-220525)
  DocumentModel,
  NotificationLogModel,
  ErrorLogModel,
  LcaModel,
  H1BModel,
  VisaModel,
  JobNAdvModel,
  ActivityLogModel,
  PaymentModel,
  AccountsPayableModel,
  EmpTaxformModel,
  EmpPayConfigModel,
  // EmpAdvancePayModel, // // (Deprecated - 040625)
  EmpAdjustmentModel,
  EmpDeductionModel,
  // EmpMiscPayModel, // // (Deprecated - 040625)
  EmpOtherPayModel,
  EmpPrevPayModel,
  EmpBonusPayModel,
  SalaryProfileModel,
  ReconciliationModel,
  CandidateModel,
  JobModel,
  CompanyModal,
  SubmissionModel,
  InterviewModel,
  PlacementModel,
  UserRefModel,
  TemplateModel,
  EmailLogModel,
  SkillsModel,
  HotlistModel,
  CandidatePlatformCredentialModel,
  IntegrationBsModel,
  IntegrationAccessModel,
  ReportModel,
  CandidatePlatformQuestionAnswerModel,
  EmailAccountModel,
  AuthTokenModel,
  

};
