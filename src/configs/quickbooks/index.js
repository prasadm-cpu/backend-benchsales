import qbMappings from "./qbmap.config.js";
import dbMappings from "./dbmap.config.js";

const { 
    InvoiceConfig: qbInvoiceConfig,
    ClientConfig: qbClientConfig,
    APInvoiceConfig: qbAPInvoiceConfig,
    APPaymentConfig: qbAPPaymentConfig,
    VendorConfig: qbVendorConfig,
    TimeActivityConfig: qbTimeActivityConfig,
    ItemConfig: qbItemConfig,
    AccountConfig: qbAccountConfig,
    AttachmentConfig: qbAttachmentConfig
} = qbMappings;

const { 
    InvoiceConfig: dbInvoiceConfig,
    ClientConfig: dbClientConfig,
    APInvoiceConfig: dbAPInvoiceConfig,
    VendorConfig: dbVendorConfig
} = dbMappings;

const qbConfig = {
    company: { entity: 'CompanyInfo' },
    invoices: { entity: 'Invoice', config: qbInvoiceConfig, collection: 'Invoice', dbConfig: dbInvoiceConfig },
    customers: { entity: 'Customer', config: qbClientConfig, collection: 'Client', dbConfig: dbClientConfig },
    payments: { entity: 'Payment', config: null },
    bills: { entity: 'Bill', config: qbAPInvoiceConfig, collection: 'AccountPayable', dbConfig: dbAPInvoiceConfig },
    billpayments: { entity: 'BillPayment', config: qbAPPaymentConfig },
    vendors: { entity: 'Vendor', config: qbVendorConfig, collection: 'Vendor', dbConfig: dbVendorConfig },
    timesheets: { entity: 'TimeActivity', config: qbTimeActivityConfig },
    items: { entity: 'Item', config: qbItemConfig },
    accounts: { entity: 'Account', config: qbAccountConfig },
    terms: { entity: 'Term' },
    employees: { entity: 'Employee' },
    uploads: { entity: 'upload', config: qbAttachmentConfig }
    // attachables: { entity: 'attachable', config: qbAttachmentConfig }
};

export { qbConfig };