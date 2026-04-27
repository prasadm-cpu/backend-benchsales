export const templateConfig = {
    invoice: {
        created: ({ user, hours }) => `Invoice created and mailed by ${user} for ${hours} hours.`,
        qbIntegration: ({ invoiceId }) => `Invoice ${invoiceId} synced to QB`
    },
    timesheet: {
        created: ({ user, hours }) => `Timesheet has been submitted with ${hours} hours by ${user}.`,
        approved: ({ user, hours }) => `Approved with ${hours} hours by ${user}.`,
    }
};

export const CurrencyType = {
    1: "USD",
    2: "INR"
};

export const BooleanType = {
    1: true,
    2: false
};

export const TaxType = {
    true: 'TAX',
    false: 'NON'
};

export const UserRoles = {
    1: "ADMIN",
    2: "RA",
    3: "BDM",
    4: "RECRUITER",
    5: "EMPLOYEE",
    6: "HR",
    7: "FINANCE",
    8: "IMMIGRATION",
    30: "OTHER"
};