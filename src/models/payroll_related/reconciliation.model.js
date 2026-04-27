import { model, Schema } from "mongoose";
import { services } from "../../utils/dbRegistry.util.js";

const ReconciliationSchema = new Schema({
    payrollId: {
        type: Number,
        // required: true,
        index: true
    },
    provider: {
        type: String,
        enum: ['Quickbooks'], //  Square payroll, Gusto, ADP, QB payroll, Paycor, Papaya Global
        required: true,
        index: true
    },
    name: {
        firstName: String,
        lastName: String
    },
    month: {
        type: Number,
        required: true
    },
    year: {
        type: Number,
        required: true
    },
    records: [{
        payDate: { type: Date },
        timeperiod: { from: Date, to: Date },
        totalHrs: { type: Number },
        paidHrs: { type: Number },
        cost: { type: Number },
    }],
    // payDate: {
    //     type: Date
    // },
    // timeperiod: {
    //     from: Date,
    //     to: Date
    // },
    // totalHrs: {
    //     type: Number
    // },
    // paidHrs: {
    //     type: Number
    // },
    // cost: {
    //     type: Number
    // },
    version: {
        type: Number,
        required: true
    },
    addedBy: {
        type: Number,
        required: true
    }
},{
    timestamps: { createdAt: "addedOn", updatedAt: "updatedOn" },
});

ReconciliationSchema.post("insertMany", async function (docs, next) {
    try {
        const operations = docs.filter(data => data.payrollId)
            .map(data => ({ updateOne: { filter: { uiid: data.payrollId }, update: { $set: {status: 4, "amounts.paid": data.records.reduce((acc, record) => acc+=record.cost, 0)}, 'paymentInfo.on': new Date() } } }));
        const response = await services['Payroll'].service.bulkWrite(null, operations, null, null, 27, 'payroll');
        console.log("Payroll update-many response ::: ", response);
        next();
    } catch (error) {
        next(new Error('Reconciliation Schema Post-insertMany error ::: ' + error));
    }
});

export const ReconciliationModel = model("Reconciliation", ReconciliationSchema);