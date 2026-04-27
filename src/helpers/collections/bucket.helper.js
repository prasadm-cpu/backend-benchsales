import { putFileTos3 } from "../../services/s3.service.js";

async function uploadToBucket({ file, params, fileIds, workforce_upload = false }) {
  try {
    const pathParams = (typeof params === 'object' && params !== null) ? params : {};
    const now = new Date();
    const monthYear = `${String(now.getMonth() + 1).padStart(2, '0')}_${now.getFullYear()}`;
    const folderPath = [...Object.values(pathParams), monthYear].filter(Boolean).join('/');

    if (Array.isArray(file) && file.length > 0) {
      return await Promise.all(file.map(async (doc, index) => {
        // workforce_upload is passed to putFileTos3 to toggle bucket
        const bucketUrl = await putFileTos3(folderPath, doc ,workforce_upload);
        return { 
          fileRefId: Array.isArray(fileIds) ? fileIds[index] : fileIds || doc.originalname, 
          ...bucketUrl 
        }
      }))
    } else {
      return await putFileTos3(folderPath, file, workforce_upload);
    }
  } catch (error) {
    throw error;
  }
};

export { uploadToBucket };
