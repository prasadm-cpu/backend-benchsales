import { Schema } from "mongoose";
import {isValidPhoneNumber} from "libphonenumber-js";

export const PhoneFormatSchema = new Schema({
    code: { 
        type: String, 
        required: function () { return this.required; } 
    },
    number: { 
        type: Number,
        required: function () { return this.required; },
        // validate: {
        //     validator: function (value) {
        //         const update = this.getUpdate();
        //         let formattedNum = `${update.code || this.code}${value}`;
        //         return isValidPhoneNumber(formattedNum);
        //     },
        //     message: function (props) {
        //         return `${props.value} is not a valid phone number`;
        //     }
        // } 

        
    }
}, { _id: false });

PhoneFormatSchema.pre('validate', function (next) {
    if (this.code && this.number) {
      let formattedNum = `${this.code}${this.number}`;
      if (!isValidPhoneNumber(formattedNum)) {
        return next(new Error(`${formattedNum} is not a valid phone number`));
      }
    }
    next();
});

export const MobileSchema = new Schema({
    primary: {
        type: PhoneFormatSchema,
        required: true,
        default: null
    },
    secondary: {
        type: PhoneFormatSchema,
        required: false,
        default: null
    }
}, { _id: false });

export const AddressSchema = new Schema({
    country: {
        type: String,
        default: null
    },
    state: {
        type: String,
        default: null
    },
    city: {
        type: String,
        default: null
    },
    zipCode: {
        type: Number,
        default: null
    },
    address1: {
        type: String,
    },
    address2: {
        type: String,
    },
    comments: {
        type: String,
    },
    county: {
        type: String,
    }
},
{_id: false}
);

export const EmailField = {
    type: String,
    lowercase: true,
    trim: true,
    match: [/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, 'Invalid Email Address!']
};