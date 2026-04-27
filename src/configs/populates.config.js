const populateConfig = {
  Employee: {
    // WorkAuth: { path: 'workAuth', model: 'WorkAuth', localField: 'workAuth', foreignField: 'uiid', justOne: false }, // // (Deprecated-220525)
    Placement: {
      path: "placements",
      model: "Placement",
      localField: "placements",
      foreignField: "uiid",
      justOne: false,
    },
    PlacementWithClient: {
      path: "placements",
      model: "Placement",
      localField: "placements",
      foreignField: "uiid",
      justOne: false,
      populate: {
        path: "jobInfo.billClient",
        model: "Client",
        localField: "jobInfo.billClient",
        foreignField: "uiid",
        select: "businessName",
      },
    },
    EduDoc: {
      path: "educationDetails.documents",
      model: "Document",
      localField: "educationDetails.documents",
      foreignField: "uiid",
      justOne: false,
    },
    passportDoc: {
      path: "passport.documents",
      model: "Document",
      localField: "passport.documents",
      foreignField: "uiid",
      justOne: false,
    },
    i94Doc: {
      path: "i94.documents",
      model: "Document",
      localField: "i94.documents",
      foreignField: "uiid",
      justOne: false,
    },
    i140Doc: {
      path: "i140.documents",
      model: "Document",
      localField: "i140.documents",
      foreignField: "uiid",
      justOne: false,
    },
    eVerifyDoc: {
      path: "eVerify.documents",
      model: "Document",
      localField: "eVerify.documents",
      foreignField: "uiid",
      justOne: false,
    },
    Delegator: {
      path: "approvalFlow.delegator",
      model: "Employee",
      localField: "approvalFlow.delegator",
      foreignField: "uiid",
    },
    Approver: {
      path: "approvalFlow.approvers",
      model: "Employee",
      localField: "approvalFlow.approvers",
      foreignField: "uiid",
    },
    Delegated: {
      path: "approvalFlow.delegatedTo",
      model: "Employee",
      localField: "approvalFlow.delegatedTo",
      foreignField: "uiid",
    },
    Approved: {
      path: "approvalFlow.approverTo",
      model: "Employee",
      localField: "approvalFlow.approverTo",
      foreignField: "uiid",
    },
    Approved_Approver: {
      path: "approvalFlow.approverTo",
      model: "Employee",
      localField: "approvalFlow.approverTo",
      foreignField: "uiid",
      justOne: false,
      populate: {
        path: "approvalFlow.approvers",
        model: "Employee",
        localField: "approvalFlow.approvers",
        foreignField: "uiid",
        select: "firstName lastName uiid employmentType",
      },
    },
    W4Form: {
      path: "w4Form",
      model: "EmpTaxform",
      localField: "w4Form",
      foreignField: "uiid",
      justOne: false,
    },
    W2Form: {
      path: "w2Form",
      model: "EmpTaxform",
      localField: "w2Form",
      foreignField: "uiid",
      justOne: false,
    },
    Form1099: {
      path: "form1099",
      model: "EmpTaxform",
      localField: "form1099",
      foreignField: "uiid",
      justOne: false,
    },
    Parent: {
      path: "linkedTo",
      model: "Employee",
      localField: "linkedTo",
      foreignField: "uiid",
    },
  },
  Client: {
    Contact: {
      path: "contacts",
      model: "Contact",
      localField: "contacts",
      foreignField: "uiid",
      justOne: false,
    },
    Placement: {
      path: "placements",
      model: "Placement",
      localField: "placements",
      foreignField: "uiid",
      justOne: false,
    },
    PlacementWithEmp: {
      path: "placements",
      model: "Placement",
      localField: "placements",
      foreignField: "uiid",
      justOne: false,
      populate: {
        path: "employeeId",
        model: "Employee",
        localField: "employeeId",
        foreignField: "uiid",
        select:
          "firstName lastName email.primary mobile.primary jobTitle employmentType",
      },
    },
    Document: {
      path: "documents.list",
      model: "Document",
      localField: "documents.list",
      foreignField: "uiid",
      justOne: false,
    },
    DocPlacement: {
      path: "documents.placement",
      model: "Placement",
      localField: "documents.placement",
      foreignField: "uiid",
      justOne: false,
      populate: {
        path: "employeeId",
        model: "Employee",
        localField: "employeeId",
        foreignField: "uiid",
        select: "firstName lastName employmentType",
      },
    },
  },
  Vendor: {
    Contact: {
      path: "contacts",
      model: "Contact",
      localField: "contacts",
      foreignField: "uiid",
      justOne: false,
    },
    Placement: {
      path: "consultants",
      model: "Placement",
      localField: "consultants",
      foreignField: "uiid",
      justOne: false,
    },
    PlacementWithEmp: {
      path: "consultants",
      model: "Placement",
      localField: "consultants",
      foreignField: "uiid",
      justOne: false,
      populate: {
        path: "employeeId",
        model: "Employee",
        localField: "employeeId",
        foreignField: "uiid",
        select: "firstName lastName email.primary mobile.primary jobTitle",
      },
    },
    Document: {
      path: "documents.list",
      model: "Document",
      localField: "documents.list",
      foreignField: "uiid",
      justOne: false,
    },
    DocPlacement: {
      path: "documents.placement",
      model: "Placement",
      localField: "documents.placement",
      foreignField: "uiid",
      justOne: false,
      populate: {
        path: "employeeId",
        model: "Employee",
        localField: "employeeId",
        foreignField: "uiid",
        select: "firstName lastName employmentType",
      },
    },
    LinkPlacement: {
      path: "linkPlacements",
      model: "Placement",
      localField: "linkPlacements",
      foreignField: "uiid",
      justOne: false,
      populate: {
        path: "employeeId",
        model: "Employee",
        localField: "employeeId",
        foreignField: "uiid",
        select: "firstName lastName employmentType",
      },
    },
  },
  Contact: {
    Entity: { path: "entity" },
  },

  Timesheet: {
    Employee: {
      path: "employeeId",
      model: "Employee",
      localField: "employeeId",
      foreignField: "uiid",
    },
    Client: {
      path: "clientId",
      model: "Client",
      localField: "clientId",
      foreignField: "uiid",
    },
    Placement: {
      path: "placementId",
      model: "Placement",
      localField: "placementId",
      foreignField: "uiid",
    },
    Invoice: {
      path: "invoiceId",
      model: "Invoice",
      localField: "invoiceId",
      foreignField: "uiid",
    },
    InvInEntries: {
      path: "dailyEntries.invoiceId",
      model: "Invoice",
      localField: "dailyEntries.invoiceId",
      foreignField: "uiid",
    },
    UpdatedBy: {
      path: "auditHistory.updatedBy",
      model: "Employee",
      localField: "auditHistory.updatedBy",
      foreignField: "uiid",
    },
  },
  Invoice: {
    Employee: {
      path: "employeeId",
      model: "Employee",
      localField: "employeeId",
      foreignField: "uiid",
    },
    Client: {
      path: "clientId",
      model: "Client",
      localField: "clientId",
      foreignField: "uiid",
    },
    // Placement: {
    //   path: "jobId",
    //   model: "Placement",
    //   localField: "jobId",
    //   foreignField: "uiid",
    // },
  },
  Payment: {
    Entity: { path: "entityId", localField: "entityId", foreignField: "uiid" },
    Invoice: {
      path: "billedInvoices.invoiceId",
      model: "Invoice",
      localField: "billedInvoices.invoiceId",
      foreignField: "uiid",
    },
  },

  // Immigrations-related
  LCA: {
    Employee: {
      path: "employeeId",
      model: "Employee",
      localField: "employeeId",
      foreignField: "uiid",
    },
    Paper: {
      path: "attachments.paper",
      model: "Document",
      localField: "attachments.paper",
      foreignField: "uiid",
    },
    Cert: {
      path: "attachments.certified",
      model: "Document",
      localField: "attachments.certified",
      foreignField: "uiid",
    },
    Entity: {
      path: "jobDetails.billClient",
      localField: "jobDetails.billClient",
      foreignField: "uiid",
    },
  },
  H1B: {
    Employee: {
      path: "employeeId",
      model: "Employee",
      localField: "employeeId",
      foreignField: "uiid",
    },
  },
  Visa: {
    Employee: {
      path: "employeeId",
      model: "Employee",
      localField: "employeeId",
      foreignField: "uiid",
    },
    Document: {
      path: "approvalDetails.attachments",
      model: "Document",
      localField: "approvalDetails.attachments",
      foreignField: "uiid",
    },
  },
  JobNAdv: {
    Employee: {
      path: "employeeId",
      model: "Employee",
      localField: "employeeId",
      foreignField: "uiid",
    },
  },
  // Greencard: { // // (Archived-220525)
  //     Employee: { path: 'employeeId', model: 'Employee', localField: 'employeeId', foreignField: 'uiid' },
  //     LaborDoc: { path: 'labor.documents', model: 'Document', localField: 'labor.documents', foreignField: 'uiid' },
  //     i485Doc: { path: 'i485.documents', model: 'Document', localField: 'i485.documents', foreignField: 'uiid' }
  // },

  AccountPayable: {
    Employee: {
      path: "employeeId",
      model: "Employee",
      localField: "employeeId",
      foreignField: "uiid",
    },
    Vendor: {
      path: "vendorId",
      model: "Vendor",
      localField: "vendorId",
      foreignField: "uiid",
    },
    Document: {
      path: "documents",
      model: "Document",
      localField: "documents",
      foreignField: "uiid",
      justOne: false,
    },
    Approver: {
      path: "approverId",
      model: "Employee",
      localField: "approverId",
      foreignField: "uiid",
    },
    InvClient: {
      path: "invoiceDetails.clientId",
      model: "Client",
      localField: "invoiceDetails.clientId",
      foreignField: "uiid",
    },
    InvVendor: {
      path: "invoiceDetails.vendorId",
      model: "Vendor",
      localField: "invoiceDetails.vendorId",
      foreignField: "uiid",
    },
  },
  Payroll: {
    Employee: {
      path: "employeeId",
      model: "Employee",
      localField: "employeeId",
      foreignField: "uiid",
    },
    Placement: {
      path: "jobId",
      model: "Placement",
      localField: "jobId",
      foreignField: "uiid",
    },
    Timesheet: {
      path: "timesheets.ids",
      model: "TimeSheet",
      localField: "timesheets.ids",
      foreignField: "uiid",
      justOne: false,
    },
    TimesheetWithInvoice: {
      path: "timesheets.ids",
      model: "TimeSheet",
      localField: "timesheets.ids",
      foreignField: "uiid",
      justOne: false,
      populate: {
        path: "invoiceId",
        model: "Invoice",
        localField: "invoiceId",
        foreignField: "uiid",
        select: "invoiceNum amounts",
      },
    },
    SalProfile: {
      path: "salaryProfileId",
      model: "SalaryProfile",
      localField: "salaryProfileId",
      foreignField: "uiid",
    },
    PayConfig: {
      path: "payConfigId",
      model: "EmpPayConfig",
      localField: "payConfigId",
      foreignField: "uiid",
    },
    Adjustment: {
      path: "adjustments.ids",
      model: "EmpAdjustment",
      localField: "adjustments.ids",
      foreignField: "uiid",
    },
    InsuranceDed: {
      path: "deductions.insurance.ids",
      model: "EmpDeduction",
      localField: "deductions.insurance.ids",
      foreignField: "uiid",
    },
    RegularDed: {
      path: "deductions.regular.ids",
      model: "EmpDeduction",
      localField: "deductions.regular.ids",
      foreignField: "uiid",
    },
    OtherPay: {
      path: "otherPays.ids",
      model: "EmpOtherPay",
      localField: "otherPays.ids",
      foreignField: "uiid",
    },
    PlacementWithClient: {
      path: "jobId",
      model: "Placement",
      localField: "jobId",
      foreignField: "uiid",
      populate: {
        path: "jobInfo.billClient",
        model: "Client",
        localField: "jobInfo.billClient",
        foreignField: "uiid",
        select: "businessName",
      },
    },
    ShortPay: {
      path: "adjustments.short.ids",
      model: "EmpAdjustment",
      localField: "adjustments.short.ids",
      foreignField: "uiid",
      justOne: false,
    },
    ExcessPay: {
      path: "adjustments.excess.ids",
      model: "EmpAdjustment",
      localField: "adjustments.excess.ids",
      foreignField: "uiid",
      justOne: false,
    },
  },
  Reconciliation: {
    Payroll: {
      path: "payrollId",
      model: "Payroll",
      localField: "payrollId",
      foreignField: "uiid",
    },
    Employee: {
      path: "addedBy",
      model: "Employee",
      localField: "addedBy",
      foreignField: "uiid",
    },
  },

  // Employee-related
  EmpTaxform: {
    Employee: {
      path: "employeeId",
      model: "Employee",
      localField: "employeeId",
      foreignField: "uiid",
      justOne: false,
    },
    Document: {
      path: "documents",
      model: "Document",
      localField: "documents",
      foreignField: "uiid",
      justOne: false,
    },
  },
  EmpPayConfig: {
    Employee: {
      path: "employeeId",
      model: "Employee",
      localField: "employeeId",
      foreignField: "uiid",
      justOne: false,
    },
    Placement: {
      path: "jobId",
      model: "Placement",
      localField: "jobId",
      foreignField: "uiid",
      justOne: true,
    },
    SalProfile: {
      path: "profile",
      model: "SalaryProfile",
      localField: "profile",
      foreignField: "uiid",
    },
  },
  EmpBonusPay: {
    ReferredId: {
      path: "referredId",
      model: "Employee",
      localField: "referredId",
      foreignField: "uiid",
      justOne: true,
    },
    Placement: {
      path: "jobId",
      model: "Placement",
      localField: "jobId",
      foreignField: "uiid",
      justOne: true,
    },
  },
  EmpOtherPay: {
    Employee: {
      path: "employeeId",
      model: "Employee",
      localField: "employeeId",
      foreignField: "uiid",
      justOne: true,
    },
    Timesheets: {
      path: "timesheetId",
      model: "TimeSheet",
      localField: "timesheetId",
      foreignField: "uiid",
      justOne: false,
      populate: {
        path: "clientId",
        model: "Client",
        localField: "clientId",
        foreignField: "uiid",
        select: "businessName",
      },
    },
  },

  UserRef: {
    Submission: {
      path: "submissions",
      model: "Submission",
      localField: "uiid",
      foreignField: "addedBy",
      justOne: false,
    },
    Interview: {
      path: "interview",
      model: "Interview",
      localField: "uiid",
      foreignField: "addedBy",
      justOne: false,
    },
    Placement: {
      path: "Placement",
      model: "Placement",
      localField: "uiid",
      foreignField: "addedBy",
      justOne: false,
    },
  },

  EmpAdjustment: {
    Employee: {
      path: "employeeId",
      model: "Employee",
      localField: "employeeId",
      foreignField: "uiid",
    },
    Placement: {
      path: "jobId",
      model: "Placement",
      localField: "jobId",
      foreignField: "uiid",
    },
    Client: {
      path: "clientId",
      model: "Client",
      localField: "clientId",
      foreignField: "uiid",
    },
  },
  //      Job: {
  //      Company: { path: 'companyId',model: 'Company',   localField: 'companyId',  foreignField: 'companyId',   select: 'companyName companyWebsiteUrl companyProfileDiceUrl'
  //      }
  //  },

  Candidate: {
    UserRef: {
      path: "assignedBy",
      model: "UserRef",
      localField: "assignedBy",
      foreignField: "uiid",
      justOne: false,
      select: "firstName lastName",
    },
    CandidateVersion: {
      path: "candidateVersion",
      model: "CandidateVersion",
      localField: "uiid",
      foreignField: "candidateId",
      select: "uiid summary experiences templateNo updatedAt notes isLatest skills addedBy",
      populate: {  // Nested populate
        path: "addedBy",
        model: "UserRef",
        localField: "addedBy",
        foreignField: "uiid",
        select: "firstName lastName uiid"
      }
    },
  },

  Submission: {
    Candidate: {
      path: "candidateId",
      model: "Candidate",
      localField: "candidateId",
      foreignField: "uiid",
      justOne: true,
      select: "firstName lastName",
  
    }, 
    UserRef:{
      path:"addedBy",
      model:"UserRef",
      localField:"addedBy",
      foreignField:"uiid",
      justOne:true,
      select:"firstName lastName"
    },

   

    Job: {
      path: "jobId",
      model: "Job",
      localField: "jobId",
      foreignField: "jobId",
      justOne: true,
      populate: {
        path: "companyId",
        model: "Company",
        localField: "companyId",
        foreignField: "companyId",
        justOne: true,
        select: "companyName companyWebsiteUrl companyProfileDiceUrl ",
      },
      select:
        "jobTitle jobLocation jobDescription jobPageUrl addedOn companyId  postedOn",
    },
   
    Contact: {
      path: "companyId",
      model: "Contact",
      localField: "companyId",
      foreignField: "companyId",
      justOne: true,
      select: "contacts",
    }, 
Interview: {
  path: "Interview",
  model: "Interview",
  match: (doc) => ({
    companyId: doc.companyId,
    candidateId: doc.candidateId
  }),
  select: {
    interviewDetails: { $slice: 1 }
  }
}

  },

  Interview: {
    Candidate: {
      path: "candidateId",
      model: "Candidate",
      localField: "candidateId",
      foreignField: "uiid",
      justOne: true,
      select: "firstName lastName",
    },

    Job: {
      path: "jobId",
      model: "Job",
      localField: "jobId",
      foreignField: "jobId",
      justOne: true,
      populate: {
        path: "companyId",
        model: "Company",
        localField: "companyId",
        foreignField: "companyId",
        justOne: true,
        select: "companyName companyWebsiteUrl companyProfileDiceUrl",
      },
      select:
        "jobTitle jobLocation jobDescription jobPageUrl addedOn companyId postedOn",
    },

    // Submission: {
    //   path: "submissionData",
    //   model: "Submission",
    //   localField: "candidateId",
    //   foreignField: "candidateId",
    //   justOne: true,
    //   select: "billRate payRate submissionDate poc",
    // },

    // Placement: {
    //   path: "placementData",
    //   model: "Placement",
    //   localField: "candidateId",
    //   foreignField: "candidateId",
    // //     match: (doc) => ({
    // //   candidateId: doc.candidateId,
    // //   jobId: doc.jobId
    // // }),

    //   justOne: true,
    //   select: "joiningDate employmentType workLocation",

    // },
  },

  Job: {
    Company: {
      path: "companyId",
      model: "Company",
      localField: "companyId",
      foreignField: "companyId",
      justOne: true,
      select: "companyName companyWebsiteUrl companyProfileDiceUrl",
    },
  },

  EmailLog: {
    Candidate: {
      path: "identity.candidate",
      model: "Candidate",
      localField: "identity.candidate",
      foreignField: "uiid",
      justOne: true,
    },
    CandidateVersion: {
      path: "identity.candidateVersion",
      model: "CandidateVersion",
      localField: "identity.candidateVersion",
      foreignField: "uiid",
      justOne: true,
    },
    Contact: {
      path: "identity.contact",
      model: "Contact",
      localField: "identity.contact",
      foreignField: "uiid",
      justOne: true,
    },
    Company: {
      path: "identity.company",
      model: "Company",
      localField: "identity.company",
      foreignField: "companyId",
      justOne: true,
    },
    Job: {
      path: "identity.job",
      model: "Job",
      localField: "identity.job",
      foreignField: "jobId",
      justOne: true,
    },
    UserRef: {
      path: "identity.user",
      model: "UserRef",
      localField: "identity.user",
      foreignField: "uiid",
      justOne: true,
    },
  },

  Integrationaccess: {
    IntegrationBs: { path: 'integrationId', model: 'IntegrationBs', localField: 'integrationId', foreignField: 'uiid', justOne: true },
    AddedBy: { path: 'addedBy', model: 'UserRef', localField: 'addedBy', foreignField: 'uiid', justOne: true },
    UserId: { path: 'userId', model: 'UserRef', localField: 'userId', foreignField: 'uiid', justOne: true },
  },
  Integrationbs: {
    AddedBy: { path: 'addedBy', model: 'UserRef', localField: 'addedBy', foreignField: 'uiid', justOne: true },
  },
  Credithistory: {
    AddedBy: { path: 'addedBy', model: 'UserRef', localField: 'addedBy', foreignField: 'uiid', justOne: true },
    UserId: { path: 'userId', model: 'UserRef', localField: 'userId', foreignField: 'uiid', justOne: true },
    IntegrationBs: { path: 'integrationId', model: 'IntegrationBs', localField: 'integrationId', foreignField: 'uiid', justOne: true },
    IntegrationAccess: { path: 'integrationAccessId', model: 'IntegrationAccess', localField: 'integrationAccessId', foreignField: 'uiid', justOne: true },
  },

  ...["EmpDeduction", "EmpPrevPay"].reduce((acc, collection) => {
    acc[collection] = {
      Employee: {
        path: "employeeId",
        model: "Employee",
        localField: "employeeId",
        foreignField: "uiid",
        justOne: false,
      },
    };
    return acc;
  }, {}),
};

const searchConfig = {
  Employee: [
    { key: "firstName", type: "text" },
    { key: "lastName", type: "text" },
    { key: "middleName", type: "text" },
    { key: "email.primary", type: "text" },
    { key: "uiid", type: "integer" },
  ],
  Client: [
    { key: "businessName", type: "text" },
    { key: "email", type: "text" },
    { key: "phone.number", type: "integer" },
    { key: "uiid", type: "integer" },
  ],
  Vendor: [
    { key: "businessName", type: "text" },
    { key: "email", type: "text" },
    { key: "phone.number", type: "integer" },
    { key: "uiid", type: "integer" },
  ],
  Placement: [
    { key: "jobInfo.jobTitle", type: "text" },
    { key: "jobInfo.jobCode", type: "text" },
    { key: "uiid", type: "integer" },
  ],
  Invoice: [
    { key: "invoiceNum", type: "text" },
    { key: "clientId", type: "integer" },
  ],
  AccountPayable: [
    { key: "invoiceNum", type: "text" },
    { key: "employeeId", type: "integer" },
  ],
  SalaryProfile: [{ key: "name", type: "text" }],
  // temporary - maybe replace with ES
  Dropdown_all: [{ key: "title", type: "text" }],
  Company: [{ key: "companyName", type: "text" }],
};

export { populateConfig, searchConfig };
