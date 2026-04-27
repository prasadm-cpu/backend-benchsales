import  { model, Schema } from "mongoose";

const CounterSchema = new Schema({
    table: {
        type: String,
        lowercase: true,
        trim: true,
        unique:true,
        required: true,
    },
    count: {
        type: Number,
        required: true,
        default:0
    }
});

CounterSchema.index({ table: 'text' });

export const CounterModel = model("Counter", CounterSchema);


