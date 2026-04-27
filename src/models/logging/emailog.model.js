import { model, Schema } from "mongoose";

const EmailLogSchema = new Schema({ // can be moved to much scalable modular schema like actions for jobqueuing
    provider: {
        type: String, // Gmail, Sendgrid, Twilio
        required: true,
        index: true
    },
    sender: {
        type: String
    },
    integrationAccessId: { type: String, required: false },
    receiver: {
        type: String,
        required: true
    },
    identity: {
        candidate: { type: Number, index: true },
        candidateVersion: { type: Number, index: true },
        contact: { type: Number, index: true },
        job: { type: String, index: true },
        user: { type: Number, index: true },
        company: { type: String, index: true }
    },
    source: {
        type: String,
        enum: ['UI', 'Template', 'System'],
        default: 'UI'
    },

    // source === 'Template' ||| 'System'
    template: { // template name
        type: String
    },

    // source === 'UI'
    subject: {
        type: String
    },
    body: {
        type: String
    },

    meta: {
        audience: { type: String, enum: ['Client', 'Candidate'], required: true, index: true } // i.e; Client, Candidate, can be modified/extended as per requirement
    },
    attachments: {
        type: Schema.Types.Mixed // currently can be resume:boolean and of other fields with urls 
    },
    isMailed: {
        status: { type: Boolean, default: false },
        timestamp: Date
    },
    processing: { // for locking - can be removed if job-queue is implemented
        status: Boolean,
        timestamp: Date
    },
    isRead: {
        status: { type: Boolean, default: false },
        timestamp: Date
    }
},{
    timestamps: { createdAt: 'addedOn' }
});

EmailLogSchema.index({ addedOn: 1 }, { expires: '365d' }); // confirm if we should expire the logs or not, currently expiring after 1year

EmailLogSchema.virtual('templateInfo', {
  ref: 'Template',
  localField: 'template',
  foreignField: 'name',
  justOne: true
});

EmailLogSchema.pre('validate', function(next) {
    if (this.attachments?.resume && (!this.identity?.candidate || !this.identity?.candidateVersion)) {
        return next(new Error('Candidate identity is required for resume attachment'));
    }
    if (this.source === 'Template' && !this.template) {
        return next(new Error('Template ID is required when source is Template'));
    }
    if ((this.source === 'UI' || this.source === 'System') && (!this.subject || !this.body)) {
        return next(new Error('Subject and Body are required when source is UI or System'));
    }
    next();
});

export const EmailLogModel = model('EmailLog', EmailLogSchema);