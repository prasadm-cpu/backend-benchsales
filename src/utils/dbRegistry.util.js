import MongooseService from "../services/mongoose.service.js";
import { EmployeeCache, ClientCache } from "../utils/cacheLRU.util.js";
import {
  ClientModel,
  ContactModel,
  EmployeeModel,
  VendorModel,
  DocumentModel,
  CounterModel,
  TimeSheetModel,
  InvoiceModel,
  ActivityLogModel,
  PaymentModel,
  AccountsPayableModel,
  EmpTaxformModel,
  EmpPayConfigModel,
  // EmpAdvancePayModel, EmpMiscPayModel, // // (Deprecated - 040625)
  EmpAdjustmentModel,
  EmpPrevPayModel,
  EmpDeductionModel,
  EmpOtherPayModel,
  EmpBonusPayModel,
  LcaModel,
  H1BModel,
  VisaModel,
  JobNAdvModel,
  SalaryProfileModel,
  PayrollModel,
  ReconciliationModel,
  NotificationLogModel,
  CandidateModel,
  JobModel,
  SubmissionModel,
  CompanyModal,
  InterviewModel,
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
  
} from "../models/index.js";
import { generatePayroll } from "../helpers/collections/payroll.helper.js";
import { PlacementModel } from "../models/Candidates/placement.model.js";
import { candidateVersionModel } from "../models/Candidates/CandidateVersions.js";
import { CreditHistoryModel } from "../models/creditHistory.model.js";
// import { candidateVersionModel } from "../models/Candidates/CandidateVersions.jsx";

//import { UserRefModel } from "../models/index.js";
//import { InterviewModel } from "../models/Candidates/interview.model.js";

let EmployeeService = new MongooseService(EmployeeModel);
let ClientService = new MongooseService(ClientModel);
let VendorService = new MongooseService(VendorModel);
let ContactService = new MongooseService(ContactModel);
let PlacementService = new MongooseService(PlacementModel);
let DocumentService = new MongooseService(DocumentModel);
let CounterService = new MongooseService(CounterModel);
let TimesheetService = new MongooseService(TimeSheetModel);
let LcaService = new MongooseService(LcaModel);
let H1BService = new MongooseService(H1BModel);
let VisaService = new MongooseService(VisaModel);
let JobNAdvService = new MongooseService(JobNAdvModel);
let InvoiceService = new MongooseService(InvoiceModel);
let ActivityLogService = new MongooseService(ActivityLogModel);
let PaymentService = new MongooseService(PaymentModel);
let AccountPayableService = new MongooseService(AccountsPayableModel);
let EmpTaxformService = new MongooseService(EmpTaxformModel);
let EmpPayConfigService = new MongooseService(EmpPayConfigModel);
let EmpDeductionService = new MongooseService(EmpDeductionModel);
let EmpAdjustmentService = new MongooseService(EmpAdjustmentModel);
let EmpOtherPayService = new MongooseService(EmpOtherPayModel);
let EmpPrevPayService = new MongooseService(EmpPrevPayModel);
let EmpBonusPayService = new MongooseService(EmpBonusPayModel);
let SalaryProfileService = new MongooseService(SalaryProfileModel);
let PayrollService = new MongooseService(PayrollModel);
let ReconciliationService = new MongooseService(ReconciliationModel);
let NotificationLogService = new MongooseService(NotificationLogModel);
let CandidateService = new MongooseService(CandidateModel);
let jobService = new MongooseService(JobModel);
let contactService = new MongooseService(ContactModel);
let submissionService = new MongooseService(SubmissionModel);
let companyService = new MongooseService(CompanyModal);
let interviewService = new MongooseService(InterviewModel);
let placementService = new MongooseService(PlacementModel);
let userrefService = new MongooseService(UserRefModel);
let candidateVersionService = new MongooseService(candidateVersionModel);
let TemplateService = new MongooseService(TemplateModel);
let EmailLogService = new MongooseService(EmailLogModel);
let skillsService = new MongooseService(SkillsModel);
let hotlistService = new MongooseService(HotlistModel);
let candidatePlatformCredentialsService = new MongooseService(CandidatePlatformCredentialModel);

let integrationBsService = new MongooseService(IntegrationBsModel);
let integrationAccessService = new MongooseService(IntegrationAccessModel);
let creditHistoryService = new MongooseService(CreditHistoryModel);
let reportService = new MongooseService(ReportModel);
let candidatePlatformQuestionAnswerService = new MongooseService(CandidatePlatformQuestionAnswerModel);
let emailAccountService = new MongooseService(EmailAccountModel);
let authTokenService = new MongooseService(AuthTokenModel)


export const services = {
  // for caching purposes
  Employee: { service: EmployeeService, cache: EmployeeCache },
  Client: { service: ClientService, cache: ClientCache, qbEntity: "customers" },
  Vendor: { service: VendorService, cache: undefined, qbEntity: "vendors" },
  Contact: { service: ContactService, cache: undefined },
  // WorkAuth: { service: WorkAuthService, cache: undefined }, // // (Deprecated-220525)
  Placement: { service: PlacementService, cache: undefined },
  Document: { service: DocumentService, cache: undefined },
  Counter: { service: CounterService, cache: undefined },
  Timesheet: { service: TimesheetService, cache: undefined },
  LCA: { service: LcaService, cache: undefined },
  H1B: { service: H1BService, cache: undefined },
  Visa: { service: VisaService, cache: undefined },
  JobNAdv: { service: JobNAdvService, cache: undefined },
  Invoice: { service: InvoiceService, cache: undefined, qbEntity: "invoices" },
  ActivityLog: { service: ActivityLogService, cache: undefined },
  Payment: { service: PaymentService, cache: undefined },
  AccountPayable: {
    service: AccountPayableService,
    cache: undefined,
    qbEntity: "bills",
  },
  EmpTaxform: { service: EmpTaxformService, cache: undefined },
  EmpPayConfig: { service: EmpPayConfigService, cache: undefined },
  // EmpAdvancePay: { service: EmpAdvancePayService, cache: undefined }, // // (Deprecated - 040625)
  EmpDeduction: { service: EmpDeductionService, cache: undefined },
  EmpAdjustment: { service: EmpAdjustmentService, cache: undefined },
  // EmpMiscPay: { service: EmpMiscPayService, cache: undefined }, // // (Deprecated - 040625)
  EmpOtherPay: { service: EmpOtherPayService, cache: undefined },
  EmpPrevPay: { service: EmpPrevPayService, cache: undefined },
  EmpBonusPay: { service: EmpBonusPayService, cache: undefined },
  SalaryProfile: { service: SalaryProfileService, cache: undefined },
  Payroll: { service: PayrollService, cache: undefined },
  Reconciliation: { service: ReconciliationService, cache: undefined },
  NotificationLog: { service: NotificationLogService, cache: undefined },

  //my own new defined for the benchsale
  Candidate: { service: CandidateService, cache: undefined },
  Job: { service: jobService, cache: undefined },
  Contact: { service: contactService, cache: undefined },
  Submission: { service: submissionService, cache: undefined },
  Company: { service: companyService, cache: undefined },
  Interview: { service: interviewService, cache: undefined },
  Placement: { service: placementService, cache: undefined },
  UserRef: { service: userrefService, cache: undefined },
  CandidateVersion: { service: candidateVersionService, cache: undefined },

  Template: { service: TemplateService, cache: undefined },
  Emaillog: { service: EmailLogService, cache: undefined, skipUiid: true }, // controller function doesnt allow camelcasing - so Emaillog, not EmailLog
  Skill: { service: skillsService, cache: undefined },
  Hotlist: { service: hotlistService, cache: undefined },
  Candidateplatformcredential: { service: candidatePlatformCredentialsService, cache: undefined },
  Integrationbs: { service: integrationBsService, cache: undefined },
  Integrationaccess: { service: integrationAccessService, cache: undefined },
  Credithistory: { service: creditHistoryService, cache: undefined },
  Report: { service: reportService, cache: undefined },
  Candidateplatformqa: { service: candidatePlatformQuestionAnswerService, cache: undefined },
  EmailAccount:{service:emailAccountService,cache:undefined},
  AuthToken:{service:authTokenService, cache:undefined},
};

export const taskServices = {
  payroll: {
    monthly: generatePayroll,
    // cleanup, syncing, etc. can be added here
  },
};
