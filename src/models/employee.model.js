import { model, Schema, Types } from "mongoose";
import { MobileSchema, AddressSchema, EmailField } from "./common.model.js";

const EmployeeSchema = new Schema({
  profilePhotoUrl: {
    type: String,
    // match: [/^(https?|ftp):\/\/[^\s/$.?#].[^\s]*$/, 'Invalid Profile Photo URL!'],
    default: null
  },
  uiid : {
    type: Number,
    unique: true,
    sparse: true,
    index: true
  },
  firstName: {
    type: String,
    trim: true,
    // lowercase: true,
    required: true
  },
  middleName: {
    type: String,
    trim: true,
    // lowercase: true
  },
  lastName: {
    type: String,
    trim: true,
    // lowercase: true,
    required: true
  },
  gender: {
    type: Number,
    enum: [1, 2, 3, 4], // Gender
  },
  bloodType: {
    type: String
  },
  mobile: {
    type: MobileSchema,
    default: null,
    required: true
  },
  email: {
    primary: {
        ...EmailField,
        unique: [true, 'Email already exists!'],
        required: [true, 'Primary Email Address is required!'],
        index: true,
    },
    secondary: {
        ...EmailField,
        unique: [true, 'Email already exists!'],
        index: true,
        sparse: true,
    }
  },
  location: {
    type: AddressSchema,
    default: null
  },
  employmentType: {
    type: Number,
    enum: [1, 2, 3, 4], // EmploymentType
    default: 1,
    index: true
  },
  linkedTo: {
    type: Number,//Only for Reference Employee type
  },
  status: {
    type: Number,
    enum: [1, 2, 3, 4, 5, 6], // EmployeeStatus
    default: 1
  },
  userId: {
    type: Number,
  },
  jobRole: {
    type: String,
  },
  joinDate: {
    type: Date,
    required: true
  },
  jobTitle: {
    type: String,
    required: true,
    index: true
  },
  payrollId: {
    type: Number,
    // ref: 'Payroll', // ref with payroll inc Ids
  },
  classification: {
    type: Number,
    enum: [1, 2], // EmployeeClassification
    required: true
  },
  category: { 
    type: String // essearch category list
  },
  dob: {
    type: Date,
    required: true
  },
  managers: {
    finance: { type: Number},
    HR: { type: Number},
    immigration: { type: Number}
  },
  isExit: {
      status: { type: Boolean, index: true, default: false },
      type: { type: Number, enum: [1,2,3,4,5,6] }, // EmployeeExitType
      noticeDate: { type: Date },
  },
  onBench: { 
    type: Boolean,
    index: true,
    default: false
  },
  ssn: { // should this be masked??
    document: [Number], // ssn document
    number: Number
  },
  isUser: {
    type: Boolean,
    default: false
  },
  // ethinicity: {
  //   type: Number,
  //   enum: [1,2,3,4,5,6] // Ethnicity
  // },
  educationDetails: [
    {
    // _id: false,
    _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
    degree: { type: String },
    institute: { type: String },
    major: { type: String },
    minor: { type: String },
    gpa: { type: Number },
    startDate: { type: Date },
    endDate: { type: Date },
    documents: { type: [Number] } // doc schema ref
  },
  ],
  passport: {
    type: [
      {
      _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
      number: { type: String },
      issuedAt: { type: String },
      issueDate: { type: Date },
      expiryDate: { type: Date },
      birthPlace: { type: String },
      country: { type: String },
      status: { type: Number, enum: [1,2] }, // PassportStatus
      documents: { type: [Number] } // doc schema ref
      }
    ]
  },
  i94: {
    type:[
      {
        _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
        number: { type: String },
        doe: { type: Date },
        admitDate: { type: Date },
        exitDate: { type: Date },
        addmissionClass: { type: String }, // dropdown-search func - no enum
        priorityDate: { type: Date },
        status: { type: Number, enum: [1,2,3] }, // DocumentStatus
        documents: { type: [Number] } // doc schema ref
      }
    ]
  },
  i140: {
    type: [
      {
        _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
        petitionerSponser: { type: String },
        filingDate:  { type: Date },
        receiptNum: { type: Number },
        isApproved: { type: Boolean },
        comments: { type: String },
        documents: { type: [Number] } // doc schema ref
      }
    ],
  },
  eVerify: {
    type: [
      {
        _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
        caseNum: { type: String },
        date: { type: Date },
        status: { type: Number, enum: [1,2] }, // EverifyStatus
        verifiedBy: { type: Number }, // uiid Number - user schema
        expiryDate: { type: Date },
        verifiedDoc: { type: String },
        // verifiedDoc: { type: Number, enum: [1,2,3,4,5,6,7,8,9,10,11] }, // WADocType
        documents: { type: [Number] } // doc schema ref
      }
    ]
  },
  workAuthorization: { type: String },
  // workAuth: { type:[Number] }, // // // // (Deprecated-220525)
  //temporary placement
  placements: { type: [Number] },
  w4Form: { type: [Number] }, // taxform schema ref
  w2Form: { type: [Number] }, // taxform schema ref
  form1099: { type: [Number] }, // taxform schema ref
  immigrations: { 
    lca: [Number], // immigrations.lca schema
    h1b: [Number], // immigrations.h1b schema
    visa: [Number], // immigrations.visa schema
    // greencard: [Number] // immigrations.greencard schema
    jobNAdv: [Number], // immigrations.jobNAdv schema
  },
  approvalFlow: {
    delegator: { type: Number }, // non-billable employee uiid
    approvers: { type: [Number] }, // non-billable employees uiid
    delegatedTo: { type:[Number] }, // billable employees uiid
    approverTo: { type:[Number] }, // billable employees uiid
  },

  // payments section configs
  payConfig: { type: [Number] }, // EmpPayConfig schema ref
  // advancePay: { type: [Number] }, // EmpAdvancePay schema ref // Deprecated - 040625
  adjustments: { type: [Number] }, // EmpAdjustment schema ref
  deductions: { type: [Number] }, // EmpDeduction schema ref
  // miscPays: { type: [Number] }, // EmpMiscPayModel schema ref // Deprecated - 040625
  otherPays: { type: [Number] }, // EmpOtherPay schema ref
  prevPays: { type: [Number] }, // EmpPrevPay schema ref
  bonusPays: { type: [Number] }, // EmpBonusPay schema ref

  additionalDocs: { type: [Number] }, // doc schema
  addedBy: { // ref user schema
    type: Number,
    required: true
  }
},{
  timestamps: { createdAt: "addedOn", updatedAt: 0 }
});

EmployeeSchema.virtual('fullName').get(function () { return `${this.firstName} ${this.middleName} ${this.lastName}` });

export const EmployeeModel = model("Employee", EmployeeSchema);