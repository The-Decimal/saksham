const SKS_TAB_NAME = "sks_responses";
const SKS_HEADERS = [
  "Timestamp (IST)",
  "Student Name",
  "Submission Type",
  "Suggestion",
  "Updates Email",
  "Sem V SGPI"
];

function guardFormula(value) {
  if (value === null || value === undefined) {
    return "";
  }
  const str = String(value).trim();
  if (!str) {
    return "";
  }
  return /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
}

function getOrCreateResponseSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SKS_TAB_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SKS_TAB_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(SKS_HEADERS);
    sheet.getRange(1, 1, 1, SKS_HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: "Empty request" });
    }

    const data = JSON.parse(e.postData.contents);
    const expectedSecret = PropertiesService.getScriptProperties().getProperty("SKS_SHEETS_SECRET") || "";

    if (expectedSecret && data.secret !== expectedSecret) {
      return jsonResponse({ ok: false, error: "Unauthorized" });
    }

    const studentName = guardFormula(data.studentName).slice(0, 60);
    const submissionType = guardFormula(data.type).slice(0, 30);
    const suggestion = guardFormula(data.suggestion).slice(0, 500);
    const email = guardFormula(data.email).slice(0, 120);
    const sgpi = typeof data.sgpi === "number" ? data.sgpi.toFixed(2) : "";

    if (!studentName || (!suggestion && !email)) {
      return jsonResponse({ ok: false, error: "Invalid payload" });
    }

    const istTimestamp = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");
    const sheet = getOrCreateResponseSheet();
    sheet.appendRow([istTimestamp, studentName, submissionType, suggestion, email, sgpi]);

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: "Server error" });
  }
}