import { model, Schema } from 'mongoose';

const ErrorLogSchema = new Schema({
  method: {
    type: String,
    enum: ['GET', 'POST', 'PATCH', 'DELETE', 'PUT']
  },
  stack: {
    type: String
  },
  level: {
    type: String,
    enum: ['error', 'warn', 'info', 'debug']
  },
  userId: { // ref user schema
    type: Number,
    default: null
  },
  route: {
    type: String
  },
  statusCode: {
    type: Number
  },
  duration: {
    type: Number
  },
  metadata: {
    type: Object
  },
},{
    timestamps: { createdAt: 'addedOn' }
});

export const ErrorLogModel = model('ErrorLog', ErrorLogSchema);