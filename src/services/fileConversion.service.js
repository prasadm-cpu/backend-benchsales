import mammoth from "mammoth";
import WordExtractor from "word-extractor";
import pdfParse from "pdf-parse";
// import * as pdfParseLib from "pdf-parse";
import path from "path";
// const pdfParse = pdfParseLib.default;

export async function convertBufferToHtml(file) {
  const { originalname, buffer } = file;
  const extension = path.extname(originalname).toLowerCase().replace(".", "");
  let htmlResume = "";

  try {
    switch (extension) {
      case "pdf": {
        const data = await pdfParse(buffer);
        htmlResume = `<html><body style="white-space: pre-wrap;">${data.text}</body></html>`;
        break;
      }
      case "docx": {
        const result = await mammoth.convertToHtml({ buffer });
        htmlResume = `<html><body>${result.value}</body></html>`;
        break;
      }
      case "doc": {
        const extractor = new WordExtractor();
        const doc = await extractor.extract(buffer);
        htmlResume = `<html><body style="white-space: pre-wrap;">${doc.getBody()}</body></html>`;
        break;
      }
      case "txt": {
        htmlResume = `<html><body style="white-space: pre-wrap;">${buffer.toString("utf-8")}</body></html>`;
        break;
      }
      case "html":
      case "htm": {
        htmlResume = buffer.toString("utf-8");
        break;
      }
      default: {
        htmlResume = "";
      }
    }
  } catch (error) {
    console.log("Error in convertBufferToHtml", error)
    htmlResume = "";
  }
  return htmlResume;
}

export  async function convertFileToText(file) {
  const { originalname, buffer } = file;
  const extension = path.extname(originalname).toLowerCase().replace(".", "");
  let textResponse = "";

  try {
    switch (extension) {
      case "pdf": {
        const data = await pdfParse(buffer);
        textResponse = data.text;
        break;
      }
      case "docx": {
        const result = await mammoth.extractRawText({ buffer });
        textResponse = result.value
        break;
      }
      case "doc": {
        const extractor = new WordExtractor();
        const doc = await extractor.extract(buffer);
        textResponse = doc.getBody();
        break;
      }
      default: {
        textResponse = "";
      }
    }
  } catch (error) {
    console.error("Error converting file", error)
    textResponse = "";
  }
  return textResponse;
}
