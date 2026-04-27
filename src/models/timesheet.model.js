  import { model, Schema, Types } from "mongoose";
  import { NotificationLogModel } from "./logging/notificationLog.model.js";
  import { templateConfig } from "../configs/templates.config.js";
  import { ActivityLogModel } from "./logging/activityLog.model.js";

  const TimesheetSchema = new Schema(
    {
      uiid: {
        type: Number,
        unique: true,
        sparse: true,
        index: true,
      },
      qbSync: {
        status: { type: Number, enum: [1,2,3], default: 1 }, // QBSyncStatus
        id: String,
        token: Number,
        lastSync: Date,
        error: String
      },
      employeeId: {
        type: Number,
        required: true,
        index: true,
      },
      placementId: {
        type: Number,
        required: true,
        index: true,
      },
      clientId: { // vendor specific placements will not have timesheets
        type: Number,
        required: true,
        index: true,
      },
      invoiceId: {
          type: [Number],
          index: true
      },
      period: {
          year: Number,
          month: Number,
          from: Date,
          to: Date
      },
      periodCycle: {
          type: Number // TimesheetCycles 
      },
      status: {
        type: Number,
        enum: [1, 2, 3, 4, 5, 6], // TimesheetStatus
        default: 1 // draft
      },
      paid: {
        type: Boolean,
        default: false
      },
      comments: {
        type: String
      },
      dailyEntries: {
          type: [{
              _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
              date: { type: Number, index: true }, // date format for mapping - YYYYMMDD
              st: Number,
              tbh: Number,
              th: Number,
              comment: String,
              eventType: { type: Number, enum: [1, 2, 3, 4, 5, 6, 7, 8, 9] }, // DailyEntryStatus
              invoiceId: { type: Number, index: true} // Invoice schema (only when eventType === 9)
          }],
          // _id: false
      },
      //will it be ref to email logs schema?
      emailLogs: {
          type: [{
              _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
              status: Number,
              subject: String,
              receipient: [String],
              timestamp: Date
          }],
          // _id: false
      },
      auditHistory: {
          type: [{
              _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
              timestamp: Date,
              status: {
                type: Number,
                enum: [1, 2, 3, 4, 5, 6], // TimesheetStatus
              },
              st: Number,
              tbh: Number,
              nbh: Number,
              updatedBy: Number,
          }],
          // _id: false
      },
      approvalStatus: {
        by: Number,
        on: Date,
        comments: String
      },
      attachments: {
        type: [String] // file s3 key
      },
      amounts: {
        total: { type: Number, default: 0 },
        paid: { type: Number, default: 0 },
        adjustment: [{ payrollId: Number, amount: Number, reason: String }] // this is to track for which payroll this unpaid ts is adjusted
      },
      addedBy: { // ref user schema
          type: Number,
          required: true
      }
    },
    {
      timestamps: { createdAt: "addedOn" },
    }
  );

  TimesheetSchema.pre('save', async function (next) {
    this.paid = this.amounts.paid >= this.amounts.total;
    next();
  });

  TimesheetSchema.pre('findOneAndUpdate', async function (next) {
    try {
      const update = this.getUpdate();
      const docToUpdate = await this.model.findOne(this.getQuery());
      const { amounts } = docToUpdate;
    
      update['$set'].paid = amounts.total && update['$set']['amounts.paid'] >= amounts.total;
      next();
    } catch (error) {
      next(new Error('Timesheet Schema Pre-findOneAndUpdate error ::: ' + error));    
    }
  });

  TimesheetSchema.post('save', async function (doc, next) {
    try {
      if (doc.status === 2) {
        await doc.populate([
          { path: 'placementId', model: 'Placement', localField: 'placementId', foreignField: 'uiid', select: 'timesheetDetails.approvers' },
          { path: 'employeeId', model: 'Employee', localField: 'employeeId', foreignField: 'uiid', select: 'firstName middleName lastName' },
        ]);
        const { firstName, middleName, lastName } = doc.employeeId;
        let message = `${[firstName, middleName, lastName].filter(Boolean).join(' ')} submitted a timesheet that requires your attention!`;
        const docs = doc.placementId.timesheetDetails.approvers.map(approver => ({
          userId: approver.id, message, notifyType: 1, // title, metaUrl, eventType, isRead  
        }));
        
        await NotificationLogModel.insertMany(docs);
      };
      doc.employeeId = doc.employeeId.uiid || doc.employeeId;
      doc.placementId = doc.placementId.uiid || doc.placementId;
      next();
    } catch (error) {
      next(new Error('Timesheet Schema Post-createOps error ::: ' + error));
    }
  });

  TimesheetSchema.post('findOneAndUpdate', async function (_, next) {
    try {
        const docToUpdate = await this.model.findOne(this.getQuery());
        const { status, auditHistory } = docToUpdate;

        // when user submits the sheet, generates a log
        if (status === 2) {
          let action = templateConfig.timesheet.created({ user: 'static@mail.com', hours: auditHistory.find(obj => obj.status === status).tbh });
          await ActivityLogModel.create({ entityId: this.uiid, entityType: 'Timesheet', action, performedBy: this.addedBy });
        }
    } catch (error) {
      next(new Error('Timesheet Schema Post-findOneAndUpdate error ::: ' + error));
    }
  })

  // // will add in future when timsheet status updations ops for notification create and socket trigger... 
  // TimesheetSchema.post(['findOneAndUpdate', 'findOneAndDelete'], function (next) {
  //   try {
  //     if (this.getQuery('status') === 2) {
        
  //     }
  //   } catch (error) {
  //     next(new Error('Timesheet Schema Post-updateOps error ::: ' + error));
  //   }
  // });

  export const TimeSheetModel = model("TimeSheet", TimesheetSchema);