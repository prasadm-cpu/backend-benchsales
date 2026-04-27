import { Schema, model, trusted } from "mongoose";

const credentialSchema = new Schema(
  {
    board: String,
    userName: String,
    password: String,
  },
  { _id: false },
);

const CandidateSchema = new Schema(
  {
    uiid: {
      type: Number,
      unique: true,
      sparse: true,
      index: true,
    },

    firstName: { type: String, trim: true, required: true },
    middleName: { type: String, trim: true }, //  optional
    lastName: { type: String, trim: true, required: false },
    // mobileNumber: { type: Number, required: false },
    // alterNateMobile: { type: Number }, //  optional
    mobileNumber: [
      {
        code: { type: String, required: false },
        number: { type: String, required: false },
      },
    ],
    alterNateMobile: [
      {
        code: { type: String, required: false },
        number: { type: String, required: false },
      },
    ], //  optional

    email: { type: String, required: false },
    country: { type: String, required: true },
    state: { type: String, required: false },
    city: { type: String, required: false },
    zip: { type: Number, required: false },
    summary: { type: String, required: false },

    gender: {
      type: String,
      enum: ["Male", "Female", "Other"],
      required: false,
    },

    skills: { type: [String], default: [] },
    jobTitle: { type: String, trim: true },
    source: { type: String },

    relocate: { type: Boolean, default: false },

    //  Education section
    education: [
      {
        startDate: Date,
        endDate: Date,
        grade: String,
        school: String,
        course: String,
        fieldOfStudy: String,
        skills: [String],
        summary: String,
      },
    ],

    //  Experience section
    experiences: [
      {
        jobTitle: String,
        employmentType: String,
        companyName: String,
        location: String,
        startDate: Date,
        endDate: Date,
        jobType: String,
        skills: [String],
        keyResponsibilities: String,
      },
    ],

    //  Projects section
    projects: [
      {
        projectName: String,
        projectStatus: String,
        startDate: Date,
        endDate: Date,
        details: String,
        skills: [String],
      },
    ],

    resumeIds: { type: [Number], default: [] },
    submissions: { type: [Number], default: [] },
    notes: { type: [Number], default: [] },
    resumes: [
      {
        url: { type: String, required: true },
        key: { type: String, required: true },
      },
    ],

    coordinates: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: [0, 0] },
    },

    status: {
      type: String,
      enum: ["Approved", "Pending"],
      default: "Pending",
      required: true,
    },

    WorkAuthorization: {
      type: String,
      enum: ["H 1 B", "GC", "OPT", "CPT", "US Citizen"],
    },

    preferences: {
      jobType: { type: String, default: "" },
      currentRate: { type: String, default: "" },
      expectedRate: { type: String, default: "" },
      experience: { type: String, default: "" },
      noticePeriod: { type: String, default: "" },
      country: { type: String, default: "" },
      state: { type: String, default: "" },
      city: { type: String, default: "" },
      onProject: { type: Boolean, default: false },
      onProjectDate:{type:Date},
      onBench: { type: Boolean, default: false },
      onBenchDate:{type:Date},
      isRelocate: { type: Boolean, default: false },
      titles: { type: [String], default: [] },
      payRate:{type:Number,default:0},
      industryType: { type: [String], default: [] },
    },
    passportDetails: {
      passportNumber: { type: String, trim: true },
      status: {
        type: String,
        enum: ["Active", "Expired", "Pending"],
        default: "Pending",
      },
      placeOfIssue: { type: String, trim: true },
      placeOfBirth: { type: String, trim: true },
      issuedDate: { type: Date },
      expiryDate: { type: Date },
      issuingCountry: { type: String, trim: true },
      attachments: [
        {
          name: { type: String, trim: true },
          comment: { type: String, trim: true },
          // file: { type: String }, // store file path or URL
          key: { type: String },
          url: { type: String },
        },
      ],
        drivingAttachments: [
    {
      name: { type: String, trim: true },
      comment: { type: String, trim: true },
      // file: { type: String }, // file path or URL
      key: { type: String },
      url: { type: String },
      issuedDate: { type: Date },
      expiryDate: { type: Date },
      issuingCountry: { type: String, trim: true },
    },
  ],

  // Add workAuthorizationAttachments inside passportDetails
  workAuthorizationAttachments: [
    {
      name: { type: String, trim: true },
      comment: { type: String, trim: true },
      file: { type: String },
      key: { type: String },
      url: { type: String },
    },
  ],
    },


 
    // addedBy: { type: [Number], default: [] },

    visaDetails: {
      country: { type: String, trim: true },
      visaType: { type: String, trim: true },
      visaStatus: {
        type: String,
        enum: ["Approved", "Pending", "Rejected"],
        default: "Approved",
      },
      counsalrLocation: { type: String, trim: true },
      dsNumber: { type: String, trim: true },
      interviwDate: { type: Date },
      petitioner: { type: String, trim: true },
      receiptNumber: { type: String, trim: true },
      petitionEndDate: { type: Date },
      status: { type: String, trim: true },
      issueDate: { type: Date },
      expirationDate: { type: Date },
      attachments: [
        {
          name: { type: String, trim: true },
          comment: { type: String, trim: true },
          file: { type: String }, // store file URL or path
          key: { type: String },
          url: { type: String },
        },
      ],
    },

    BenchStartDate: Date,
    visaExpiry: Date,
    AssignedTo: String,
    addedBy: Number,
    assignedBy: { type: [Number], default: [] },
    educationDetails: { type: [Object], default: [] }, // old field kept intact

    addedOn: { type: Date, default: Date.now },

    // related to credentials
    credentials: [credentialSchema],

    modifiedOn: Date,
    updatedAt: Date,
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Geo index
CandidateSchema.virtual("candidateVersion", {
  ref: "CandidateVersion",
  localField: "uiid",
  foreignField: "candidateId",
  // justOne: true
});
CandidateSchema.set("toObject", { virtuals: true });
CandidateSchema.set("toJSON", { virtuals: true });
CandidateSchema.index({ coordinates: "2dsphere" });

export const CandidateModel = model("Candidate", CandidateSchema);
