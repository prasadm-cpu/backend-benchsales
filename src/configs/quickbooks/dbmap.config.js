import { getDocFromTarget } from "../../helpers/db.helper.js";
import { BooleanType, CurrencyType, TaxType } from "../templates.config.js";

const InvoiceConfig = {
    qbSync: {
        status: { _default: 2 },
        id: { _source: 'Id' },
        token: { _source: 'SyncToken', _type: 'toInt' },
        lastSync: { _source: 'MetaData.LastUpdatedTime', _type: 'toDate' }
    },
    invoiceNum: { _source: 'DocNumber' },
    invoiceDate: { _source: 'TxnDate', _type: Date, _reverse: true },
    dueDate: { _source: 'DueDate', _type: Date, _reverse: true },
    shippedDate: { _source: 'ShipDate', _type: Date, _reverse: true },
    clientId: { 
        _lookup: { _func: getDocFromTarget, _source: 'CustomerRef.value', _target: 'qbSync.id',  _coll: 'Client', _ret: 'uiid' }
    },
    status: { _default: 3, _field: 'Balance', _value: 0 }, // if balance 0, then status - 3(paid)
    amounts: {
        invoiced: { _source: 'TotalAmt' },
        due: { _source: 'Balance' },
        received: { _source: '', _type: 'diff', _field: ['TotalAmt', 'Balance'] }
    },
    netTerms: { 
        _lookup: { _func: getDocFromTarget, _source: 'SalesTermRef.value', _target: 'qbSync.id',  _coll: 'Dropdown', _ret: 'title' }
    },
    poNum: { _source: 'PONumber' },
    memo: { _source: 'PrivateNote' },
    currency: { _source: 'CurrencyRef.value', _type: CurrencyType, _reverse: true },
    address: {
        billing: {
            country: { _source: 'BillAddr.Country' },
            state: { _source: 'BillAddr.CountrySubDivisionCode' },
            city: { _source: 'BillAddr.City' },
            address1: { _source: 'BillAddr.Line1' },
            address2: { _source: 'BillAddr.Line2' },
            zipCode: { _source: 'BillAddr.PostalCode', _type: 'toInt' }
        }
    },
    serviceSummary: [
        { _source: 'Line', _type: 'toArray',
            _map: {
                ss: { _source: 'SalesItemLineDetail.ItemRef.name', _field: 'DetailType', _value: 'SalesItemLineDetail' },
                activity: { _source: 'Description', _field: 'DetailType', _value: 'SalesItemLineDetail' },
                quantity: { _source: 'SalesItemLineDetail.Qty', _field: 'DetailType', _value: 'SalesItemLineDetail' },
                rate: { _source: 'SalesItemLineDetail.UnitPrice', _field: 'DetailType', _value: 'SalesItemLineDetail' },
                amount: { _source: 'Amount', _field: 'DetailType', _value: 'SalesItemLineDetail' },
                attachments: { _field: 'DetailType', _value: 'SalesItemLineDetail',
                    _lookup: { _func: getDocFromTarget, _source: 'uiid', _target: 'uiid',  _coll: 'Invoice', _relation: 'attachments', _ret: 'serviceSummary' }
                },
                inclMailAttch: { _field: 'DetailType', _value: 'SalesItemLineDetail',
                    _lookup: { _func: getDocFromTarget, _source: 'uiid', _target: 'uiid',  _coll: 'Invoice', _relation: 'inclMailAttch', _ret: 'serviceSummary' }
                }
            }
        }
    ],
    finalBill: {
        subTotal: { _filter: { _source: 'Line', _field: 'DetailType', _value: 'SubTotalLineDetail' },
            _root: { _source: 'Amount' } },
        discounts: [
            { _source: 'Line', _type: 'toArray',
            _map: {
                name: { _source: 'DiscountLineDetail.DiscountAccountRef.name', _field: 'DetailType', _value: 'DiscountLineDetail' },
                comment: { _source: 'Description', _field: 'DetailType', _value: 'DiscountLineDetail' },
                type: { _source: 'DiscountLineDetail.PercentBased', _field: 'DetailType', _value: 'DiscountLineDetail', _type: BooleanType, _reverse: true },
                value: { _field: 'DetailType', _value: 'DiscountLineDetail', 
                    _cond: { 
                        _if: { _field: 'DiscountLineDetail.PercentBased', _value: true }, 
                        _then: { _source: 'DiscountLineDetail.DiscountPercent' }, _else: { _source: 'Amount' }
                } },
                }
            }
        ]
    },
    recipients: {
        cc: { _source: 'BillEmailCc.Address', _type: 'firstElem', _reverse: true },
        bcc: { _source: 'BillEmailBcc.Address', _type: 'firstElem', _reverse: true },
    },
    qbPayments: [
        { _source: 'LinkedTxn', _type: 'toArray',
            _map: {
                txnId: { _source: 'TxnId' },
                type: { _source: 'TxnType' }
            }
        }
    ],
    _skipFlatten: { _default: ['serviceSummary', 'finalBill.discounts', 'qbPayments'] }
};

const ClientConfig = {
    qbSync: {
        status: { _default: 2 },
        id: { _source: 'Id' },
        token: { _source: 'SyncToken', _type: 'toInt' },
        lastSync: { _source: 'MetaData.LastUpdatedTime', _type: 'toDate' }
    },
    businessName: { _source: 'DisplayName' },
    email: { _source: 'PrimaryEmailAddr.Address', _type: 'firstElem', _reverse: true },
    phone: {
        _filter: { _source: 'PrimaryPhone.FreeFormNumber', _split: true, _type: 'toArray' },
        _obj: {
            code: { _source: '0', _type: 'firstElem', _reverse: true },
            number: { _source: '1', _type: 'firstElem', _reverse: true }
        }
     },
    website: { _source: 'WebAddr.URI' },
    additionalInfo: { _source: 'Notes' },
    recordStatus: { _source: 'Active', _type: BooleanType, _reverse: true },
    generalInfo: {
        currencyType: { _source: 'CurrencyRef.value', _type: CurrencyType, _reverse: true },
        placementDetails: {
            // recurring: { netTerms: { 
            //     _lookup: { _func: getDocFromTarget, _source: 'SalesTermRef.value', _target: 'qbSync.id',  _coll: 'Dropdown', _ret: 'title' }
            // } },
            // permanent: { netTerms: { 
            //     _lookup: { _func: getDocFromTarget, _source: 'SalesTermRef.value', _target: 'qbSync.id',  _coll: 'Dropdown', _ret: 'title' }
            // } },
            // recurring.netTerms
            // permanent.netTerms
            // // SalesTermRef: { value: { 
            // //   _lookup: { _func: getDocFromTarget, _source: ['generalInfo.placementDetails.recurring.netTerms', 'generalInfo.placementDetails.permanent.netTerms'], 
            // //   _target: 'title',  _coll: 'Dropdown', _ret: 'qbSync.id' }
            // // } },
        },
        // locations: { _source: 'BillAddr', _field: 'isDefaultInvoice', _value: true,
        //     _obj: {
        //         country: { _source: 'Country' },
        //         state: { _source: 'CountrySubDivisionCode' },
        //         city: { _source: 'City' },
        //         street: { _source: 'Line1' },
        //         address1: { _source: 'Line2' },
        //         address2: { _source: 'Line3' },
        //         zipCode: { _source: 'PostalCode', _type: 'toInt' }
        //     }
        // }
    }
};

const APInvoiceConfig = {
    qbSync: {
        status: { _default: 2 },
        id: { _source: 'Id' },
        token: { _source: 'SyncToken', _type: 'toInt' },
        lastSync: { _source: 'MetaData.LastUpdatedTime', _type: 'toDate' }
    },
    invoiceNum: { _source: 'DocNumber' },
    invoiceDate: { _source: 'TxnDate', _type: Date, _reverse: true },
    dueDate: { _source: 'DueDate', _type: Date, _reverse: true },
    vendorId: { 
        _lookup: { _func: getDocFromTarget, _source: 'VendorRef.value', _target: 'qbSync.id',  _coll: 'Vendor', _ret: 'uiid' }
    },
    invoiceDetails: [
        { _source: 'Line', _type: 'toArray',
            _map: {
                service: { _source: 'ItemBasedExpenseLineDetail.ItemRef.name', _field: 'DetailType', _value: 'ItemBasedExpenseLineDetail' },
                description: { _source: 'Description', _field: 'DetailType', _value: 'ItemBasedExpenseLineDetail' },
                quantity: { _source: 'ItemBasedExpenseLineDetail.Qty', _field: 'DetailType', _value: 'ItemBasedExpenseLineDetail' },
                rate: { _source: 'ItemBasedExpenseLineDetail.UnitPrice', _field: 'DetailType', _value: 'ItemBasedExpenseLineDetail' },
                amount: { _source: 'Amount', _field: 'DetailType', _value: 'ItemBasedExpenseLineDetail' },
                clientId: { _field: 'DetailType', _value: 'ItemBasedExpenseLineDetail',
                    _lookup: { _func: getDocFromTarget, _source: 'ItemBasedExpenseLineDetail.CustomerRef.value', _target: 'qbSync.id',  _coll: 'Client', _ret: 'uiid' }
                },
                isTaxed: { _source: 'ItemBasedExpenseLineDetail.TaxCodeRef.value', _field: 'DetailType', _value: 'ItemBasedExpenseLineDetail', _type: TaxType, _reverse: true }
            }
        }
    ],
    amounts: {
        billed: { _source: 'TotalAmt' },
        paid: { _source: '', _type: 'diff', _field: ['TotalAmt', 'Balance'] },
        due: { _source: 'Balance' }
    },
    netTerms: { 
        _lookup: { _func: getDocFromTarget, _source: 'SalesTermRef.value', _target: 'qbSync.id',  _coll: 'Dropdown', _ret: 'title' }
    },
    memo: { _source: 'PrivateNote' },
    qbPayments: [
        { _source: 'LinkedTxn', _type: 'toArray',
            _map: {
                txnId: { _source: 'TxnId' },
                type: { _source: 'TxnType' }
            }
        }
    ],
    _skipFlatten: { _default: ['invoiceDetails', 'qbPayments'] }
};

const VendorConfig = {
    qbSync: {
        status: { _default: 2 },
        id: { _source: 'Id' },
        token: { _source: 'SyncToken', _type: 'toInt' },
        lastSync: { _source: 'MetaData.LastUpdatedTime', _type: 'toDate' }
    },
    businessName: { _source: 'CompanyName' },
    dbaName: { _source: 'DisplayName' },
    email: { _source: 'PrimaryEmailAddr.Address', _: 'firstElem', _reverse: true },
    phone: {
        _filter: { _source: 'PrimaryPhone.FreeFormNumber', _split: true, _type: 'toArray' },
        _obj: {
            code: { _source: '0', _type: 'firstElem', _reverse: true },
            number: { _source: '1', _type: 'firstElem', _reverse: true }
        }
    },
    website: { _source: 'WebAddr.URI' },
    generalInfo: {
        // locations: { _source: 'BillAddr', _field: 'isDefaultBilling', _value: true,
        //     _obj: {
        //         country: { _source: 'Country' },
        //         state: { _source: 'CountrySubDivisionCode' },
        //         city: { _source: 'City' },
        //         street: { _source: 'Line1' },
        //         address1: { _source: 'Line2' },
        //         address2: { _source: 'Line3' },
        //         zipCode: { _source: 'PostalCode', _type: 'toInt' }
        //     }
        // },
        recordStatus: { _source: 'Active', _type: BooleanType, _reverse: true }
    }
};

export default { InvoiceConfig, ClientConfig, APInvoiceConfig, VendorConfig };