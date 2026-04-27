import { model, Schema, Types } from "mongoose";
import { deletes3File } from "../services/s3.service.js";

const DocumentSchema = new Schema({
    uiid : {
        type: Number,
        unique: true,
        sparse: true,
        index: true
    },
    docType: {
        type: String,
    },
    parent: {
        employee: { type: Number, index: true },
        client: { type: Number, index: true },
        vendor: { type: Number, index: true }
    },
    ref: {
        id: { type: Number, index: true },
        entity: { type: String },
        path: { type: String }
    },
    title: {
        type: String,
    },
    docStatus: {
        type: Number,
        enum: [1, 2, 3] // WaDocStatus
    },
    file: {
        type: [
            {
                _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
                name: { type: String },       
                mimeType: { type: String },     
                type: { type: String },     
                comments: { type: String },
                status: { type: Number, enum: [1, 2] }, // single Doc based status - Experimental
                expiry: { type: Date }, // single doc based expiry
                keys: [ String ],
                uploadedOn: { type: Date, default: Date.now, immutable: true }
            }
        ]
    },
    docExpiry: { type: Date },
    comments: { type: String },
    addedBy: { // ref user schema
        type: Number,
        required: true
    }
},{
    timestamps: { createdAt: 'addedOn' }
});

// DocumentSchema.pre('findOneAndDelete', async function (next) {
//     try {
//         const doc = await this.model.findOne(this.getQuery());
//         if (doc && doc.filePath) {
//             console.log({doc});
//             const key = doc.filePath.split(baseUrl)[1];
//             await deletes3File(key);
//         }
//         next();
//     } catch (error) {
//         throw 'Document Schema Pre-delete error ::: ' + error;
//     }
// });

DocumentSchema.pre('findOneAndDelete', async function (next) { // experimental
    try {
        const doc = await this.model.findOne(this.getQuery());
        if (doc && doc.file) {
            const keys = doc.file.flatMap(list => list.keys);
            console.log({keys});
            await Promise.all(keys.map(async (key) => await deletes3File(key)));
        }
        next();
    } catch (error) {
        throw 'Document Schema Pre-delete error ::: ' + error;
    }
});

export const DocumentModel = model("Document", DocumentSchema);
