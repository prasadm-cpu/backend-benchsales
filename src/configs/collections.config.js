const commonHandler = () => ({
  fields: (payload) => ({ employeeId: payload.employeeId, ...payload }),
  validate: (payload) => !payload.employeeId || !payload.addedBy,
  response: (response) => ({
    id: response._id,
    uiid: response.uiid,
    employeeId: response.employeeId,
  }),
});

export const collectionConfig = {
  Employee: {
    fields: (payload) => ({
      firstName: payload.firstName,
      lastName: payload.lastName,
      jobTitle: payload.jobTitle,
      isUser: payload.addToUser ?? false,
      organizationId: payload.organizationId,
      addedBy: payload.addedBy,
      ...payload,
    }),
    validate: (payload) =>
      !payload.firstName ||
      !payload.lastName ||
      !payload.jobTitle ||
      !payload.addedBy ||
      (payload.addToUser && (!payload.addedBy || !payload.organizationId)),
    response: (response) => ({ employeeId: response._id, uiid: response.uiid }),
  },
  Client: {
    fields: (payload) => ({
      businessName: payload.businessName,
      email: payload.email,
      ...payload,
    }),
    validate: (payload) =>
      !payload.businessName || !payload.email || !payload.addedBy,
    response: (response) => ({
      clientId: response._id,
      uiid: response.uiid,
      qbResp: response.qbSync,
    }),
  },
  Vendor: {
    fields: (payload) => ({
      businessName: payload.businessName,
      email: payload.email,
      ...payload,
    }),
    validate: (payload) =>
      !payload.businessName || !payload.email || !payload.addedBy,
    response: (response) => ({ vendorId: response._id, uiid: response.uiid }),
  },
  // Contact: {
  //     fields: (payload) => ({ representativeName: payload.representativeName, entityRefId: payload.entityRefId, entityType: payload.entityType, phone: payload.phone, ...payload }),
  //     validate: (payload) => (payload.entityType === 'Vendor' && (!payload.representativeName)) || !payload.entityRefId || !payload.entityType || !payload.phone || !payload.phone.main || !payload.addedBy,
  //     response: (response) => ({ contactId: response._id, uiid: response.uiid, entityId: response.entityRefId, entityType: response.entityType }),
  // },

  // Contact: {
  //   fields: (p) => ({
  //     companyId: p.companyId,
  //     contacts: Array.isArray(p.contacts)
  //       ? p.contacts.map((c) => ({
  //           firstName: c.firstName,
  //           lastName: c.lastName,
  //           phone: c.phone,
  //           email: c.email,
  //         }))
  //       : [],
  //   }),
  //   validate: (p) =>
  //     !p.companyId ||
  //     !Array.isArray(p.contacts) ||
  //     p.contacts.length === 0 ||
  //     p.contacts.some((c) => !c.firstName || !c.lastName || !c.phone),
  //   response: (r) => ({
  //     companyId: r.companyId,
  //     contactsCount: r.contacts?.length || 0,
  //     uiid: r.uiid,
  //   }),
  // },
  Contact: {
    fields: (payload) => {
      // Handle both single contact and array of contacts
      if (Array.isArray(payload)) {
        // For bulkPost - array of contacts
        return payload.map((c) => ({
          companyId: c.companyId,
          entityType: c.entityType || "Vendor",
          jobId: c.jobId,
          firstName: c.firstName,
          lastName: c.lastName,
          email: c.email,
          phone: c.phone,
          designation: c.designation,
          location: c.location,
          peopleId: c.peopleId,
          hasEmail: c.hasEmail || false,
          email_lock: c.email_lock || false,
        }));
      } else {
        // For single contact
        return {
          companyId: payload.companyId,
          entityType: payload.entityType || "Vendor",
          jobId: payload.jobId,
          firstName: payload.firstName,
          lastName: payload.lastName,
          email: payload.email,
          phone: payload.phone,
          designation: payload.designation,
          location: payload.location,
          peopleId: payload.peopleId,
          hasEmail: payload.hasEmail || false,
          email_lock: payload.email_lock || false,
        };
      }
    },
    validate: (payload) => {
      if (Array.isArray(payload)) {
        return payload.some((c) => !c.companyId || !c.firstName || !c.lastName);
      }
      return !payload.companyId || !payload.firstName || !payload.lastName;
    },
    response: (response) => ({
      contactId: response._id,
      uiid: response.uiid,
      companyId: response.companyId,
      jobId: response.jobId,
    }),
  },
  Placement: {
    fields: (payload) => ({ ...payload }),
    validate: (payload) => !payload.addedBy,
    response: (response) => ({ placementId: response.uiid }),
  },
  Document: {
    fields: (payload) => ({ ...payload }),
    validate: (payload) => !payload.addedBy,
    response: (response) => ({ ...response }),
  },
  Timesheet: {
    fields: (payload) => ({ ...payload }),
    validate: (payload) => !payload.addedBy,
    response: (response) => ({
      timesheetId: response.uiid,
      employeeId: response.employeeId,
      clientId: response.clientId,
      placementId: response.placementId,
      status: response.status,
    }),
  },
  Company: {
    fields: (payload) => ({ ...payload }),
    validate: (payload) => !payload.companyId,
    response: (response) => ({
      companyName: response.companyName,
      companyWebsiteUrl: response.companyWebsiteUrl,
      companyId: response.companyId,
    }),
  },

  //Immigration-related
  LCA: {
    fields: (payload) => ({ employeeId: payload.employeeId, ...payload }),
    validate: (payload) => !payload.employeeId || !payload.addedBy,
    response: (response) => ({
      id: response._id,
      lcaId: response.uiid,
      employeeId: response.employeeId,
    }),
  },
  H1B: {
    fields: (payload) => ({ employeeId: payload.employeeId, ...payload }),
    validate: (payload) => !payload.employeeId || !payload.addedBy,
    response: (response) => ({
      id: response._id,
      h1bId: response.uiid,
      employeeId: response.employeeId,
    }),
  },
  Visa: {
    fields: (payload) => ({ employeeId: payload.employeeId, ...payload }),
    validate: (payload) => !payload.employeeId || !payload.addedBy,
    response: (response) => ({
      id: response._id,
      visaId: response.uiid,
      employeeId: response.employeeId,
    }),
  },
  // Greencard: { // // (Archived-220525)
  //     fields: (payload) => ({ employeeId: payload.employeeId, ...payload }),
  //     validate: (payload) => !payload.employeeId || !payload.addedBy,
  //     response: (response) => ({ id: response._id, gcId: response.uiid, employeeId: response.employeeId }),
  // },
  JobNAdv: {
    fields: (payload) => ({ employeeId: payload.employeeId, ...payload }),
    validate: (payload) => !payload.employeeId || !payload.addedBy,
    response: (response) => ({
      id: response._id,
      jbAdvId: response.uiid,
      employeeId: response.employeeId,
    }),
  },

  Invoice: {
    fields: (payload) => ({ clientId: payload.clientId, ...payload }),
    validate: (payload) => !payload.clientId || !payload.addedBy,
    response: (response) => ({
      id: response._id,
      invoiceId: response.uiid,
      invoiceNum: response.invoiceNum,
      clientId: response.clientId,
      qbResp: response.qbSync,
    }),
  },
  Payment: {
    fields: (payload) => ({
      entityId: payload.entityId,
      entityType: payload.entityType,
      ...payload,
    }),
    validate: (payload) =>
      !payload.entityId || !payload.entityType || !payload.addedBy,
    response: (response) => ({
      id: response._id,
      paymentId: response.uiid,
      entityId: response.entityId,
      entityType: response.entityType,
    }),
  },
  AccountPayable: {
    fields: (payload) => ({ vendorId: payload.vendorId, ...payload }),
    validate: (payload) => !payload.vendorId || !payload.addedBy,
    response: (response) => ({
      id: response._id,
      payableId: response.uiid,
      vendorId: response.vendorId,
    }),
  },

  // Employee-related
  EmpTaxform: {
    fields: (payload) => ({
      employeeId: payload.employeeId,
      taxType: payload.taxType,
      ...payload,
    }),
    validate: (payload) =>
      !payload.employeeId || !payload.taxType || !payload.addedBy,
    response: (response) => ({
      id: response._id,
      taxformId: response.uiid,
      taxType: response.taxType,
      employeeId: response.employeeId,
    }),
  },
  EmpPayConfig: commonHandler(),
  // EmpAdvancePay: commonHandler(), // // (Deprecated - 040625)
  EmpDeduction: commonHandler(),
  EmpAdjustment: commonHandler(),
  // EmpMiscPay: commonHandler(), // // (Deprecated - 040625)
  EmpOtherPay: commonHandler(),
  EmpPrevPay: commonHandler(),

  // Payroll-related
  SalaryProfile: {
    fields: (payload) => ({
      name: payload.name,
      payCycle: payload.payCycle,
      ...payload,
    }),
    validate: (payload) =>
      !payload.name || !payload.payCycle || !payload.addedBy,
    response: (response) => ({
      id: response._id,
      salProfileId: response.uiid,
      name: response.name,
      payCycle: response.payCycle,
    }),
  },
  Payroll: {
    fields: (payload) => ({
      employeeId: payload.employeeId,
      jobId: payload.jobId,
      ...payload,
    }),
    validate: (payload) =>
      !payload.employeeId || !payload.jobId || !payload.payConfigId,
    response: (response) => ({
      id: response._id,
      payrollId: response.uiid,
      employeeId: response.employeeId,
      payCycle: response.payCycle,
    }),
  },
  Submission: {
    fields: (payload) => ({
      jobId: payload.jobId,
      billRate: payload.billRate,
      payRate: payload.payRate,
      companyId: payload.companyId,
      ...payload,
    }),
    validate: (payload) => {
      return (
        !payload.jobId ||
        !payload.companyId ||
        !payload.candidateId ||
        !payload.billRate ||
        !payload.payRate
      );
    },
    response: (response) => ({ id: response._id }),
  },
  Interview: {
    fields: (payload) => ({
      jobId: payload.jobId,
      companyId: payload.companyId,
      candidateId: payload.candidateId,
      interviewDetails: payload.interviewDetails,
      ...payload,
    }),

    validate: (payload) =>
      !payload.jobId ||
      !payload.companyId ||
      !payload.candidateId ||
      !Array.isArray(payload.interviewDetails) ||
      !payload.interviewDetails.length ||
      payload.interviewDetails.some(
        (d) => !d.interviewDateTime || !d.interviewStatus || !d.interviewRound,
      ),

    response: (response) => ({
      id: response._id,
      interviewId: response.uiid,
    }),
  },
  Placement: {
    fields: (payload) => ({
      jobId: payload.jobId,
      companyId: payload.companyId,
      candidateId: payload.candidateId,
      joiningDate: payload.joiningDate,
      employmentType: payload.employmentType,
      workLocation: payload.workLocation,
      ...payload,
    }),

    validate: (payload) =>
      !payload.jobId ||
      !payload.companyId ||
      !payload.candidateId ||
      !payload.employmentType ||
      !payload.workLocation,

    response: (response) => ({
      id: response._id,
      placementId: response.uiid,
    }),
  },

  Candidate: {
    fields: (payload) => {
      const data = payload.formData ?? payload;

      return {
        firstName: data.firstName?.trim(),
        middleName: data.middleName || "",
        lastName: data.lastName || "",
        email: data.email || "",
        mobileNumber: data.mobileNumber
          ? Number(String(data.mobileNumber).replace(/\D/g, ""))
          : undefined,
        alterNateMobile: data.alterNateMobile
          ? Number(String(data.alterNateMobile).replace(/\D/g, ""))
          : undefined,
        gender: data.gender || "Other",
        jobTitle: data.jobTitle || "",
        skills: data.skills || [],
        source: data.source || "",
        location: data.location || {},
        education: data.education || [],
        experiences: data.experiences || [],
        projects: data.projects || [],
        summary: data.summary || "",
        addedBy: data.addedBy ? Number(data.addedBy) : 0,
        status: "Pending",
        ...data,
      };
    },

    validate: (payload) => {
      const data = payload.formData ?? payload;
      return !data.firstName; // only required field in schema
    },

    response: (response) => ({
      id: response._id,
      uiid: response.uiid,
      firstName: response.firstName,
      lastName: response.lastName,
      jobTitle: response.jobTitle,
      status: response.status,
      addedBy: response.addedBy,
    }),
  },

  Job: {
    fields: (payload) => ({
      companyName: payload.companyName,
      jobTitle: payload.jobTitle,
      jobId: payload.jobId,
      jobLocation: payload.jobLocation || "Remote",
      employmentType: payload.employmentType || "",
      skills: payload.skills || [],
      addedBy: payload.addedBy,
      companyId: payload.companyId,

      // Keep other fields if needed
      ...payload,
    }),
    validate: (payload) =>
      !payload.jobId ||
      !payload.companyName ||
      !payload.jobTitle ||
      !payload.addedBy, // required fields
    response: (response) => ({
      id: response._id,
      uiid: response.uiid,
      jobId: response.jobId,

      jobTitle: response.jobTitle,
      jobLocation: response.jobLocation,
      employmentType: response.employmentType,
      skills: response.skills,
      addedBy: response.addedBy,
      companyId: response.companyId,
    }),
  },

  Template: {
    fields: (payload) => ({
      name: payload.name,
      channel: payload.channel,
      body: payload.body,
      addedBy: payload.addedBy,
      ...payload,
    }),
    validate: (payload) => !payload.name || !payload.channel || !payload.body,
    response: (response) => ({
      templateId: response._id,
      uiid: response.uiid,
      channel: response.channel,
      entity: response.entity,
    }),
  },
  Emaillog: {
    // naming is not camelcased since apicontroller function is different
    fields: (payload) => ({
      provider: payload.provider,
      receiver: payload.receiver,
      ...payload,
    }),
    validate: (payload) =>
      !payload.provider ||
      !payload.receiver ||
      !payload.source ||
      !payload.meta?.audience ||
      (payload.source === "Template" && !payload.template) ||
      (payload.source === "UI" && (!payload.subject || !payload.body)),
    response: (response) => ({
      id: response._id,
      provider: response.provider,
      receiver: response.receiver,
    }),
  },
  Hotlist: {
    fields: (payload) => ({
      addedBy: payload.addedBy,
      ...payload,
    }),
    validate: (payload) => !payload.addedBy || !payload.name,
    response: (response) => ({
      name: response.name,
      uiid: response.uiid,
      addedBy: response.addedBy,
      num_result: response.records.length,
    }),
  },
  Candidateplatformcredential: {
    fields: (payload) => ({
      addedBy: payload.addedBy,
      ...payload,
    }),
    validate: (payload) =>
      !payload.platform ||
      !payload.emailId ||
      !payload.password ||
      !payload.candidateId,
    response: (response) => ({
      uiid: response.uiid,
    }),
  },
  Integrationbs: {
    fields: (payload) => ({ addedBy: payload.addedBy, ...payload }),
    validate: (payload) =>
      !payload.addedBy || !payload.name || !payload.category || !payload.type,
    response: (response) => ({ name: response.name, uiid: response.uiid }),
  },
  Integrationaccess: {
    fields: (payload) => ({ addedBy: payload.addedBy, ...payload }),
    validate: (payload) => !payload.addedBy || !payload.integrationId,
    response: (response) => ({ uiid: response.uiid }),
  },
  Credithistory: {
    fields: (payload) => ({ addedBy: payload.addedBy, ...payload }),
    validate: (payload) =>
      !payload.integrationId || !payload.integrationAccessId,
    response: (response) => ({ uiid: response.uiid }),
  },
  Candidateplatformquestionanswer: {
    fields: (payload) => ({ addedBy: payload.addedBy, ...payload }),
    validate: (payload) =>
      !payload.key || !payload.fieldType || !payload.questions,
    response: (response) => ({ uiid: response.uiid }),
  },
};
