import CryptoJS from 'crypto-js';
import xlsx from 'xlsx';
import { aesKey } from '../configs/env.config.js';
import { mappingConfig, ReconciliationConfig } from "../configs/mappings.config.js";
import { ResponseHandler } from './wrappers/responseWrapper.util.js';
import archiver from 'archiver';
import puppeteer from 'puppeteer';
import { services } from './dbRegistry.util.js';
;
import dns from "dns/promises";

export function getNestedArray(obj, path) {
    if (!path) return null;
    return path.split('.').reduce((acc, key) => acc?.[key], obj);
}

export function generateFolderPath(orgName, entity, category) {
  // const currentYearMonth = moment().format("MM_YYYY");
  const now = new Date();
  const currentYearMonth = `${String(now.getMonth() + 1).padStart(2, '0')}_${now.getFullYear()}`;
  // return `${orgName}/${entity}/${category}/${currentYearMonth}`;  // other companies
  return `tektree/${currentYearMonth}`; // only for tektree
}

export function generateServerFileName(
  candidateId,
  documentId,
  versionId,
  originalName
) {
  const fileExtension = originalName.split(".").pop();
  return `${candidateId}_${documentId}_${versionId}.${fileExtension}`;
}

const upperCase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const lowerCase = "abcdefghijklmnopqrstuvwxyz";
const number = "0123456789";
const symbol = "&()#*$@";
const allChars = upperCase + lowerCase + number + symbol;

export function generateSecret(length = 10) {
    if (length < 8) length = 8;

    let secret =
        upperCase[Math.floor(Math.random() * upperCase.length)] +
        lowerCase[Math.floor(Math.random() * lowerCase.length)] +
        number[Math.floor(Math.random() * number.length)] +
        symbol[Math.floor(Math.random() * symbol.length)];

    while (secret.length < length) {
        secret += allChars[Math.floor(Math.random() * allChars.length)];
    }

    return secret;
};

// // testing purpose
// const newSecret = generateSecret();
// console.log({newSecret});

export function valueToDate(value, type = 'relative') { // type = 'relative' || 'unix'
    if (!value) return null;
    if (type === 'unix') return new Date(value); // value already in ms

    let now = new Date();
    return new Date(now.getTime() + value * 1000);
};

export function dateToValue(date, type = 'relative') { // type = 'relative' || 'unix'
    if (!date) return null;
    const timestamp = new Date(date).getTime();
    if (type === 'unix') return timestamp; // value already in ms

    let now = Date.now();
    let diffInSec = Math.floor((timestamp - now) / 1000);
    return diffInSec > 0 ? diffInSec : 0;
};

export async function processEncryption(value = "", processType = 'encrypt') {
  return new Promise((resolve) => {
      if (processType === 'decrypt') {
          const decrypt = CryptoJS.AES.decrypt(value, aesKey).toString(CryptoJS.enc.Utf8);
          resolve(decrypt || null);
      } else {
          const encrypt = CryptoJS.AES.encrypt(value, aesKey).toString();
          resolve(encrypt || null);
      }
    });  
};

export function formatDate(date, separator = '/') {
    if (!(date instanceof Date)) {
        date = new Date(date);
    }
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}${separator}${mm}${separator}${dd}`;
};

export function parseDate(dateStr, separator = '/', format = 'YYMMDD') {
    if (typeof dateStr !== 'string') return null;
    const dateArray = dateStr.split(separator).map(Number);
    let yyyy, mm, dd;
    switch (format) {
        case 'YYMMDD':
            [yyyy, mm, dd] = dateArray;
            break;
        case 'MMDDYY':
            [mm, dd, yyyy] = dateArray;
            break;
        default:
            throw new Error(`Unsupported date format: ${format}`);
    }
    return new Date(Date.UTC(yyyy, mm - 1, dd));
};

export function generateCode(source, input) {
    switch (source) {
        case 'Invoice': {
            const now = new Date();
            return (String(now.getFullYear()).slice(-2) + String(now.getMonth() + 1).padStart(2, '0') + String(input).padStart(4, '0'));
        }
        case 'Placement': {
            if (!input.shortCode || (input.jobCount !== 0 && !input.jobCount)) ResponseHandler.error(27, 500, 'Client - Missing parameters!', 'shortCode (or) jobCount');
            return input.shortCode + '-' + String(input.jobCount + 1).padStart(3, '0');
        }
        default:
            throw new Error(`Unsupported GenerateCode source: ${source}`);
    }
};

export function parseExcelFile(fileBuffer, provider) {
    const workbook = xlsx.read(fileBuffer?.buffer);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = xlsx.utils.sheet_to_json(sheet, { range: 4 }); // as per xls file, header starts at row 5

    return rows.filter(row => !(row['Name']?.toLowerCase() === 'total'))
        .map(row => ReconciliationConfig?.[provider]?.['Payroll'](row));
};

export function generateExcelFile(data, provider, sheetName = 'Sheet1') {
    const mappedData = data.map(row => mappingConfig?.[provider](row) ?? row);
    const worksheet = xlsx.utils.json_to_sheet(mappedData);
    const headers = Object.keys(mappedData[0] || {});
    worksheet['!cols'] = headers.map((key) => ({
        wch: Math.max(key.length, ...mappedData.map((row) => (row[key] ? row[key].toString().length : 0)))
    }));

    // // Note: custom styles not supported in xlsx-community edition, for styling we need pro-edition. Other similar packages are size-heavy
    // headers.forEach((_, colIndex) => {
    //     const cellAddress = xlsx.utils.encode_cell({ r: 0, c: colIndex });
    //     if (!worksheet[cellAddress]) return;
    //     worksheet[cellAddress].s = { font: { bold: true} };
    // });

    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, sheetName);
    return xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx', cellStyles: true });
};

export async function createArchive({ entries, type = 'zip', level = 9, target }) {
    if (!['zip', 'tar'].includes(type)) ResponseHandler.error(27, 500, 'Unsupported archive type. Use "zip" or "tar".', type);
    const archive = archiver(type, { zlib: { level: level } });
    archive.pipe(target);

    entries.forEach((entry) => {
        switch (true) {
            case Array.isArray(entry):
                entry.forEach((list) => { archive.append(list.file, { name: list.name }) });
                break;
            default:
                archive.append(entry.file, { name: entry.name });
                break;
        }
    });

    return await archive.finalize();
};


export function computeSignature({ body, secret, ...data }) {
    const bodyHash = body ? CryptoJS.SHA256(JSON.stringify(body)).toString(CryptoJS.enc.Hex) : '';
    const payload = [body ? JSON.stringify(bodyHash) : '', ...Object.values(data)].join('\n');
    return CryptoJS.HmacSHA256(payload, secret).toString(CryptoJS.enc.Hex);
};

export async function generatePdf({ html }) {
    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }); 

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '20px', bottom: '20px', left: '20px', right: '20px' }
    });

    await browser.close();
    return pdfBuffer;
};

export async function getCredentials({ accessId }) {
    const IntegrationAccess = services["Integrationaccess"];
    const response = await IntegrationAccess.service.findOne(
        { uiid: accessId, status: 1 },
        null,
        { lean: true },
        false,
        {
            path: "integrationId",
            model: "IntegrationBs",
            localField: "integrationId",
            foreignField: "uiid",
            justOne: true,
        },
        27,
        "Integrationaccess",
        false
    );
    if (!response) throw new Error("Apollo credentials not found");
    return response;
}

export async function verifyEmail(email) {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regex.test(email)) {
        return { valid: false, reason: "Invalid email format" };
    }
    const domain = email.split("@")[1];
    try {
        await dns.resolve(domain);
        const mxRecords = await dns.resolveMx(domain);
        if (!mxRecords || mxRecords.length === 0) {
            return { valid: false, reason: "No MX records found" };
        }
        return { valid: true };
    } catch (err) {
        return { valid: false, reason: "Domain does not exist" };
    }
}

export function fillMissingInterviewDates({data = [], startDate = "", endDate = ""}) {
  if (!Array.isArray(data) || !startDate || !endDate) return;
  const start = new Date(startDate);
  const end = new Date(endDate);
  start.setUTCHours(0, 0, 0, 0);
  end.setUTCHours(23, 59, 59, 999);
  for (const record of data) {
    if (!Array.isArray(record.aggData)) continue;
    const dateMap = {};
    for (const item of record.aggData) {
      dateMap[item.date] = item.count;
    }
    const filled = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const formatted = d.toISOString().split("T")[0];
      filled.push({
        date: formatted,
        count: dateMap[formatted] ?? 0
      });
    }
    record.aggData = filled;
  }
}