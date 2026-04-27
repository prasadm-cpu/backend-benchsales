import { getDocFromTarget } from "../../helpers/db.helper.js";
import { upsertQBRecord } from "../../helpers/qb.helper.js";
import { BooleanType, CurrencyType, TaxType } from "../templates.config.js";

const InvoiceConfig = {
  Id: { _source: 'qbSync.id' },
  SyncToken: { _source: 'qbSync.token', _type: 'toString' },
  DocNumber: { _source: 'invoiceNum' },
  TxnDate: { _source: 'invoiceDate', _type: Date },
  DueDate: { _source: 'dueDate', _type: Date },
  CustomerRef: { value: { 
    _lookup: { _func: getDocFromTarget, _source: 'clientId', _target: 'uiid',  _coll: 'Client', _ret: 'qbSync.id' }
  } },
  TotalAmt: { _source: 'amounts.invoiced' }, // QB auto calculates if Qty & Rate is provided // [{Qty * Rate}]
  SalesTermRef: { value: { 
    _lookup: { _func: upsertQBRecord, _source: 'netTerms', _target: 'Name', _coll: 'terms', _ret: 'Id' }
  } },
  PONumber: { _source: 'poNum' },
  PrivateNote: { _source: 'memo' },
  CurrencyRef: { value: { _source: 'currency', _type: CurrencyType } },
  BillAddr: {
    Country: { _source: 'address.billing.country' },
    CountrySubDivisionCode: { _source: 'address.billing.state' }, // state_name for US, province for CA
    City: { _source: 'address.billing.city' },
    Line1: { _source: 'address.billing.address1' },
    Line2: { _source: 'address.billing.address2' },
    PostalCode: { _source: 'address.billing.zipCode', _type: 'toString' },
  },
  // ShipFromAddr: { // Not mapping to QB
  //   Country: { _source: 'address.from.country' },
  //   CountrySubDivisionCode: { _source: 'address.from.state' }, // state_name for US, province for CA
  //   City: { _source: 'address.from.city' },
  //   Line1: { _source: 'address.from.address1' },
  //   Line2: { _source: 'address.from.address2' },
  //   PostalCode: { _source: 'address.from.zipCode', _type: 'toString' },
  // },
  Line: [ 
    { _source: 'serviceSummary', _type: 'toArray', _firstElem: true,
      _map: {
        Description: { _source: 'activity' },
        DetailType: { _default: 'SalesItemLineDetail' },
        LineNum: { _default: 1 },
        SalesItemLineDetail: {
          Qty: { _source: 'quantity' },
          UnitPrice: { _source: 'rate' },
          TaxCodeRef: { value: { _default: 'TAX' } }, // 'TAX' for taxable, 'NON' for non-taxable
          ItemRef: { value: { 
              _lookup: { _func: upsertQBRecord, _source: 'ss', _target: 'Name', _coll: 'items', _ret: 'Id', _relation: 'Invoice' }
            }
          }
        },
        Amount: { _source: 'amount' } // QB auto calculates if Qty & Rate is provided // Qty * Rate
      }
    },
    // { _source: 'serviceSummary', _type: 'toArray', _firstElem: false,
    //   _map: {
    //     Description: { _source: 'activity' },
    //     DetailType: { _default: 'GroupLineDetail' },
    //     GroupLineDetail: {
    //       Qty: { _source: 'quantity' },
    //       Amount: { _source: 'amount' }
    //     },
    //   }
    // },
    { _source: 'finalBill', _type: 'toArray',
      _map: {
        DetailType: { _default: 'SubTotalLineDetail' },
        Amount: { _source: 'subTotal' },
        SubTotalLineDetail: {
        //   ItemRef: {
        //     // value: { _default: '5' }
        //   }
        }
      }
    },
    { _source: 'finalBill.discounts', _type: 'toArray', _addAll: true, 
      _map: {
        Description: { _source: 'comment' },
        DetailType: { _default: 'DiscountLineDetail' },
        DiscountLineDetail: {
          PercentBased: { _source: 'type', _type: BooleanType },
          DiscountPercent: { _source: 'value', _field: 'type', _value: 1 },
          DiscountAccountRef: { value: { 
              _lookup: { _func: upsertQBRecord, _source: 'name', _target: 'Name', _coll: 'accounts', _ret: 'Id', _relation: 'Discount' }
            }
          }
        },
        Amount: { _source: 'value', _field: 'type', _value: 2 }
      }
    }
  ],
  // DiscountAmt: { _source:  },
  // TrackingNum: { _source:  }
  BillEmail: { Address: { 
    _lookup: { _func: getDocFromTarget, _source: 'clientId', _target: 'uiid',  _coll: 'Client', _ret: 'email', _type: 'firstElem' }
  } },
  BillEmailCc: { Address: { _source: 'recipients.cc', _type: 'firstElem' } },
  BillEmailBcc: { Address: { _source: 'recipients.bcc', _type: 'firstElem' } },
  ShipDate: { _source: 'shippedDate', _type: Date },
};

const ClientConfig = {
  Id: { _source: 'qbSync.id' },
  SyncToken: { _source: 'qbSync.token', _type: 'toString' },
  DisplayName: { _source: 'businessName' }, 
  FullyQualifiedName: { _source: 'businessName' }, 
  CompanyName: { _source: 'businessName' },
  PrimaryEmailAddr: {
    Address: { _source: 'email', _type: 'firstElem' }
  },
  PrimaryPhone: {
    FreeFormNumber: { _source: 'phone', _type: 'firstElem', _join: ['code', 'number'] }
  },
  WebAddr: {
    URI: { _source: 'website' }
  },
  Notes: { _source: 'additionalInfo' },
  Active: { _source: 'recordStatus', _type: BooleanType },
  CurrencyRef: { value: { _source: 'generalInfo.currencyType', _type: CurrencyType } },
  SalesTermRef: { value: { 
    _lookup: { _func: upsertQBRecord, _source: ['generalInfo.placementDetails.recurring.netTerms', 'generalInfo.placementDetails.permanent.netTerms'], _target: 'Name', _coll: 'terms', _ret: 'Id' }
  } },
  BillAddr: {
    _filter: { _source: 'generalInfo.locations', _field: 'isDefaultInvoice', _value: true },
    _obj: {
      Country : { _source: 'country' },
      CountrySubDivisionCode: { _source: 'state' },
      City: { _source: 'city' },
      Line1: { _source: 'street' },
      Line2: { _source: 'address1' },
      Line3: { _source: 'address2' },
      PostalCode: { _source: 'zipCode', _type: 'toString' }
    }
  },
  // ShipAddr: {
  //   _filter: { _source: 'generalInfo.locations', _field: 'isDefaultInvoice', _value: true },
  //   _obj: {
  //     Country : { _source: 'country' },
  //     CountrySubDivisionCode: { _source: 'state' },
  //     City: { _source: 'city' },
  //     Line1: { _source: 'street' },
  //     Line2: { _source: 'address1' },
  //     Line3: { _source: 'address2' },
  //     PostalCode: { _source: 'zipCode', _type: 'toString' }
  //   }
  // },
  PrintOnCheckName: { _source: 'businessName' }
};

const APInvoiceConfig = {
  Id: { _source: 'qbSync.id' },
  SyncToken: { _source: 'qbSync.token', _type: 'toString' },
  DocNumber: { _source: 'invoiceNum' },
  TxnDate: { _source: 'invoiceDate', _type: Date },
  DueDate: { _source: 'dueDate', _type: Date },
  VendorRef: { value: {
    _lookup: { _func: getDocFromTarget, _source: 'vendorId', _target: 'uiid',  _coll: 'Vendor', _ret: 'qbSync.id' }
  } },
  TotalAmt: { _source: 'amounts.billed' },
  Line: [
    { _source: 'invoiceDetails', _type: 'toArray',
      _map: {
        Description: { _source: 'description' },
        DetailType: { _default: 'ItemBasedExpenseLineDetail' },
        ItemBasedExpenseLineDetail: {
          Qty: { _source: 'quantity' },
          UnitPrice: { _source: 'rate' },
          TaxCodeRef: { value: { _source: 'isTaxed', _type: TaxType } },
          ItemRef: { value: { 
              _lookup: { _func: upsertQBRecord, _source: 'service', _target: 'Name', _coll: 'items', _ret: 'Id', _relation: 'APInvoice' }
            }
          },
          CustomerRef: { value: { 
            _lookup: { _func: getDocFromTarget, _source: 'clientId', _target: 'uiid',  _coll: 'Client', _ret: 'qbSync.id' }
          } },
        },
        Amount: { _source: 'amount' } // QB auto calculates if Qty & Rate is provided // Qty * Rate
      }
    }
  ],
  SalesTermRef: { value: { 
    _lookup: { _func: upsertQBRecord, _source: 'netTerms', _target: 'Name', _coll: 'terms', _ret: 'Id' }
  } },
  PrivateNote: { _source: 'memo' }
};

const APPaymentConfig = {
  Id: { _source: 'qbSync.id' },
  SyncToken: { _source: 'qbSync.token', _type: 'toString' },
  DocNumber: { _source: 'refNum' },
  TxnDate: { _source: 'paymentDate', _type: Date },
  VendorRef: { value: {
    _lookup: { _func: getDocFromTarget, _source: 'entityId', _target: 'uiid',  _coll: 'Vendor', _ret: 'qbSync.id' }
  } },
  Line: [
    { _source: 'payments', _type: 'toArray',
      _map: {
        Amount: { _source: 'orgAmt' },
        LinkedTxn: [ { _source: '', _type: 'toArray',
            _map: {
              TxnId: { _source: '' },
              TxnType: { _source: '' }
            }
        } ]
      }
    }
  ],
  TotalAmt: { _source: 'paidAmt' },
  PayType: { _source: 'payType' }, // valid QB values - Check, CreditCard
  CheckPayment: { _field: 'payType', _value: 'Check',
    BankAccountRef: { value: { _source: '' } }
  },
  CreditCardPayment: { _field: 'payType', _value: 'CreditCard',
    CCAccountRef: { value: { _source: '' } }
  },
  PrivateNote: { _source: 'comments' }
};

const VendorConfig = {
  Id: { _source: 'qbSync.id' },
  SyncToken: { _source: 'qbSync.token', _type: 'toString' },
  CompanyName: { _source: 'businessName' },
  DisplayName: { _source: 'dbaName' },
  PrimaryEmailAddr: {
    Address: { _source: 'email', _type: 'firstElem' }
  },
  PrimaryPhone: {
    FreeFormNumber: { _source: 'phone', _type: 'firstElem', _join: ['code', 'number'] }
  },
  WebAddr: {
    URI: { _source: 'website' }
  },
  // TaxIdentifier: { _source: 'federalId' },
  BillAddr: {
    _filter: { _source: 'generalInfo.locations', _field: 'isDefaultBilling', _value: true },
    _obj: {
      Country : { _source: 'country' },
      CountrySubDivisionCode: { _source: 'state' },
      City: { _source: 'city' },
      Line1: { _source: 'street' },
      Line2: { _source: 'address1' },
      Line3: { _source: 'address2' },
      PostalCode: { _source: 'zipCode', _type: 'toString' }
    }
  },
  Active: { _source: 'generalInfo.recordStatus', _type: BooleanType }
};

const TimeActivityConfig = {
  Id: { _source: 'qbSync.id' },
  SyncToken: { _source: 'qbSync.token', _type: 'toString' },
  NameOf: { _default: 'Employee' }, // Valid values: Vendor or Employee.
  TxnDate: { _source: 'addedOn', _type: Date },
  StartTime: { 
    dateTime: { _source: 'period.from', _type: Date }
  },
  EndTime: { 
    dateTime: { _source: 'period.to', _type: Date }
  },
  BillableStatus: { _default: 'Billable' },
  // HourlyRate: { _source:  } // Required if BillableStatus is set to Billable
  CustomerRef: { value: { // Required if BillableStatus is set to Billable
    _lookup: { _func: getDocFromTarget, _source: 'clientId', _target: 'uiid',  _coll: 'Client', _ret: 'qbSync.id' }
  } },
  // EmployeeRef: { value: { //  Required if NameOf is set to Employee
  //   _lookup: { _func: getDocFromTarget, _source: 'employeeId', _target: 'uiid',  _coll: 'Employee', _ret: 'qbSync.id' }
  // } },
  Description: { _source: 'comments' },
  Taxable: { _default: true }
};

const ItemConfig = {
  Id: { _source: 'qbSync.id' },
  SyncToken: { _source: 'qbSync.token', _type: 'toString' },
  Name: { _source: 'title' },
  Type: { _default: 'Service' },
  IncomeAccountRef: { // As per Email-conf 30/06/25
    value: { _source: 'incAccId' }
  },
  ExpenseAccountRef: { 
    value: { _source: 'expAccId' }
  }
};

const AccountConfig = { // // As per Email-conf 01/07/25 - default is Sales of Product Income
  Id: { _source: 'qbSync.id' },
  SyncToken: { _source: 'qbSync.token', _type: 'toString' },
  Name: { _source: 'title' },
  AccountType: { _source: 'accType' },
  AccountSubType: { _source: 'accSubType' }
};

// const NettermConfig = { // // Manually-Added by admin
//   Name: { _source: 'title' },
//   Active: { _source: 'isActive' },
//   Type: { _source: 'type' }, // 'Standard', 'Date Driven'
//   DueDays: { _source: 'dueDays' }, // Type === 'Standard'
//   DayOfMonthDue: { _source: 'dayOfMonth' }, // Type === 'Date Driven'
//   DueNextMonthDays: { _source: 'dueNextMonth' }, // Type === 'Date Driven'
// };

const AttachmentConfig = {
  // Id: { _source: 'qbSync.id' },
  // SyncToken: { _source: 'qbSync.token', _type: 'toString' },
  FileName: { _source: 'fileName' },
  Attachment: { _source: 'attachment' },
  // Note: { _source: '' },
  // Category: { _source: '' }, // valid - Contact Photo, Document, Image, Receipt, Signature, Sound, Other
  ContentType: { _source: 'attachment', _type:'toContentType' }, // image/jpg
  AttachableRef: [
      { 
        IncludeOnSend: { _source: 'inclToMail' }, // On 'Save and Send', send through mail 
        EntityRef: {
          type: { _source: 'parentRef.entity' }, // entity_name
          value: { _source: 'parentRef.id' } // entity_name qbId
        }
      }
  ],
};

export default { InvoiceConfig, ClientConfig, APInvoiceConfig, APPaymentConfig, VendorConfig, TimeActivityConfig, ItemConfig, AccountConfig, AttachmentConfig };