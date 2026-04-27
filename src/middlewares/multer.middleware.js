import multer from "multer";
import { AsyncWrapper } from "../utils/wrappers/responseWrapper.util.js";

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 50 * 1024 * 1024 },
  });
console.log("here id your route");

export const uploadFile = (req, res, next) => {
  const collections = [
    "documents",
    "employees",
    "clients",
    "vendors",
    "immigrations",
    "placements",
    "emptaxforms",
    "empotherpays",
    "empdeductions",
    "timesheets",
    "lcas",
    "h1bs",
    "visas",
    "accountpayables",
    "invoices",
    "reconciliations",
    //removed candidates form here for /add endpoint
    "candidates",
    "userrefs",
    "companys",
  ];

  const { collection } = req.params;

  //const { uploadType = 'single', field = 'doc', max = 5 } = req.query;
  const { uploadType = "multiple", field = "file", max = 5 } = req.query;

  const normalizedCollection = collection?.toLowerCase();

  // WHILE USING THIS BE AWARE THIS CASE IS FOR THE FLEX UPLOAD IF YOUR COLLECTINO DATA IS WRONG IT MAY FALL HERE
  if (!collection) {
    let middleware;
    switch (uploadType) {
      case "single":
        middleware = upload.single(field);
        break;
      case "multiple":
        middleware = upload.array(field, parseInt(max));
        break;
      case "fields":
        middleware = upload.fields([{ name: field, maxCount: parseInt(max) }]);
        break;
      default:
        middleware = upload.array(field, parseInt(max));
    }

    return middleware(req, res, (err) => {
      if (err) {
        console.error("❌ Multer error (flex route):", err);
        return next(err);
      }
      next();
    });
  }

  if (!collections.includes(normalizedCollection)) return next();



  console.log("here is upload type", uploadType);

  let middleware;
  switch (uploadType) {
    case "single":
      middleware = upload.single(field);
      break;

    case "multiple":
      console.log("🧩 Using upload.array with field:", field);
      middleware = upload.array(field, parseInt(max));
      break;
    case "fields":
      middleware = upload.fields([{ name: field, maxCount: parseInt(max) }]);
      break;
    default:
      return next(new Error("Invalid upload type"));
  }

  middleware(req, res, (err) => {
    if (err) {
      console.error("❌ Multer error:", err);
      return next(err);
    }

    console.log("📂 Uploaded files:", req.files);
    next();
  });
};
