/**
 * Job Tracker — Google Apps Script Backend
 * Bound to a Google Sheet containing a tab named "Jobs".
 *
 * Required Script Property:
 *   API_TOKEN  Shared secret validated on every GET and POST request.
 *
 * Row 1 headers (exact order):
 *   id | company | role | location | job_link | source | status | applied_date |
 *   salary | contact_person | contact_email | follow_up_date | notes | created_at | updated_at
 */

var SHEET_NAME = 'Jobs';

var HEADERS = [
  'id',
  'company',
  'role',
  'location',
  'job_link',
  'source',
  'status',
  'applied_date',
  'salary',
  'contact_person',
  'contact_email',
  'follow_up_date',
  'notes',
  'created_at',
  'updated_at',
];

var REQUIRED_FIELDS = ['company', 'role', 'status'];
var ALLOWED_STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected', 'Ghosted'];
var ALLOWED_SOURCES = ['LinkedIn', 'Naukri', 'Company Site', 'Referral', 'Other'];
var DATE_FIELDS = ['applied_date', 'follow_up_date'];
var TIMESTAMP_FIELDS = ['created_at', 'updated_at'];
var IMMUTABLE_FIELDS = ['id', 'created_at', 'updated_at'];
var LOCK_TIMEOUT_MS = 15000;

/**
 * Handles GET requests.
 * Supported: ?action=list&token=<API_TOKEN>
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var authError = verifyToken_(params.token);
    if (authError) {
      return jsonResponse_(authError);
    }

    var action = String(params.action || '').trim();
    if (action !== 'list') {
      return jsonResponse_({ success: false, error: 'Unsupported action. Use action=list.' });
    }

    var sheet = getJobsSheet_();
    var records = readAllRecords_(sheet);
    return jsonResponse_({ success: true, data: records });
  } catch (err) {
    return jsonResponse_({ success: false, error: formatError_(err) });
  }
}

/**
 * Handles POST requests with JSON string body (sent as text/plain;charset=utf-8
 * from the browser to avoid CORS preflight requests).
 * Supported actions: "create" | "update" | "delete"
 */
function doPost(e) {
  var lock = null;
  try {
    var rawBody = e && e.postData && e.postData.contents;
    if (!rawBody) {
      return jsonResponse_({ success: false, error: 'Empty request body.' });
    }

    var payload;
    try {
      payload = JSON.parse(rawBody);
    } catch (_parseErr) {
      return jsonResponse_({ success: false, error: 'Invalid JSON body.' });
    }

    if (!payload || typeof payload !== 'object') {
      return jsonResponse_({ success: false, error: 'Request body must be a JSON object.' });
    }

    var token = payload.token || (e && e.parameter && e.parameter.token) || '';
    var authError = verifyToken_(token);
    if (authError) {
      return jsonResponse_(authError);
    }

    var action = String(payload.action || '').trim();
    if (action !== 'create' && action !== 'update' && action !== 'delete') {
      return jsonResponse_({
        success: false,
        error: 'Unsupported action. Use "create", "update", or "delete".',
      });
    }

    lock = LockService.getScriptLock();
    if (!lock.tryLock(LOCK_TIMEOUT_MS)) {
      return jsonResponse_({
        success: false,
        error: 'Server is busy processing another change. Please try again.',
      });
    }

    var sheet = getJobsSheet_();
    validateHeaders_(sheet);

    if (action === 'create') {
      return jsonResponse_(handleCreate_(sheet, payload.data || {}));
    }
    if (action === 'update') {
      var updateId = payload.id || (payload.data && payload.data.id) || '';
      return jsonResponse_(handleUpdate_(sheet, updateId, payload.data || {}));
    }
    var deleteId = payload.id || (payload.data && payload.data.id) || '';
    return jsonResponse_(handleDelete_(sheet, deleteId));
  } catch (err) {
    return jsonResponse_({ success: false, error: formatError_(err) });
  } finally {
    if (lock && lock.hasLock()) {
      lock.releaseLock();
    }
  }
}

function handleCreate_(sheet, input) {
  if (!input || typeof input !== 'object') {
    return { success: false, error: 'Missing job data.' };
  }

  var record = {};
  for (var i = 0; i < HEADERS.length; i++) {
    var key = HEADERS[i];
    if (IMMUTABLE_FIELDS.indexOf(key) !== -1) {
      continue;
    }
    record[key] = normalizeInputValue_(input[key]);
  }

  var validationError = validateRecord_(record);
  if (validationError) {
    return { success: false, error: validationError };
  }

  var now = new Date().toISOString();
  record.id = Utilities.getUuid();
  record.created_at = now;
  record.updated_at = now;

  var rowValues = HEADERS.map(function (h) {
    return toCellValue_(record[h]);
  });

  var targetRow = sheet.getLastRow() + 1;
  var range = sheet.getRange(targetRow, 1, 1, HEADERS.length);
  // Format text columns as plain text so dates like "2026-12-21" are never coerced.
  formatRowAsTextColumns_(sheet, targetRow);
  range.setValues([rowValues]);

  return { success: true, data: record };
}

function handleUpdate_(sheet, id, input) {
  var targetId = String(id || '').trim();
  if (!targetId) {
    return { success: false, error: 'Missing job id.' };
  }
  if (!input || typeof input !== 'object') {
    return { success: false, error: 'Missing update data.' };
  }

  var match = findRowById_(sheet, targetId);
  if (!match) {
    return { success: false, error: 'Job not found.' };
  }

  var timeZone = getTimeZone_(sheet);
  var merged = rowToObject_(match.values, timeZone);

  for (var i = 0; i < HEADERS.length; i++) {
    var key = HEADERS[i];
    if (IMMUTABLE_FIELDS.indexOf(key) !== -1) {
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(input, key)) {
      merged[key] = normalizeInputValue_(input[key]);
    }
  }

  var validationError = validateRecord_(merged);
  if (validationError) {
    return { success: false, error: validationError };
  }

  merged.updated_at = new Date().toISOString();

  var rowValues = HEADERS.map(function (h) {
    return toCellValue_(merged[h]);
  });

  formatRowAsTextColumns_(sheet, match.rowNumber);
  sheet.getRange(match.rowNumber, 1, 1, HEADERS.length).setValues([rowValues]);

  return { success: true, data: merged };
}

function handleDelete_(sheet, id) {
  var targetId = String(id || '').trim();
  if (!targetId) {
    return { success: false, error: 'Missing job id.' };
  }

  var match = findRowById_(sheet, targetId);
  if (!match) {
    return { success: false, error: 'Job not found.' };
  }

  sheet.deleteRow(match.rowNumber);
  return { success: true, data: { id: targetId } };
}

function getJobsSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Script must be bound to a Google Sheet.');
  }
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    throw new Error('Sheet tab "' + SHEET_NAME + '" not found.');
  }
  return sheet;
}

function validateHeaders_(sheet) {
  if (sheet.getLastRow() === 0) {
    throw new Error('Row 1 headers are missing in the "Jobs" sheet.');
  }
  var headerValues = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  for (var i = 0; i < HEADERS.length; i++) {
    var actual = String(headerValues[i] || '').trim();
    if (actual !== HEADERS[i]) {
      throw new Error(
        'Header mismatch in column ' + (i + 1) + ': expected "' + HEADERS[i] + '", got "' + actual + '".'
      );
    }
  }
}

function readAllRecords_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return [];
  }
  validateHeaders_(sheet);

  var timeZone = getTimeZone_(sheet);
  var rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  var records = [];

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (!String(row[0] || '').trim()) {
      continue;
    }
    records.push(rowToObject_(row, timeZone));
  }

  return records;
}

function findRowById_(sheet, targetId) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return null;
  }
  var rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === targetId) {
      return { rowNumber: i + 2, values: rows[i] };
    }
  }
  return null;
}

function rowToObject_(row, timeZone) {
  var obj = {};
  for (var i = 0; i < HEADERS.length; i++) {
    var key = HEADERS[i];
    var val = row[i];
    if (val instanceof Date) {
      if (DATE_FIELDS.indexOf(key) !== -1) {
        obj[key] = Utilities.formatDate(val, timeZone, 'yyyy-MM-dd');
      } else if (TIMESTAMP_FIELDS.indexOf(key) !== -1) {
        obj[key] = val.toISOString();
      } else {
        obj[key] = val.toISOString();
      }
    } else if (val === null || val === undefined) {
      obj[key] = '';
    } else {
      obj[key] = String(val);
    }
  }
  return obj;
}

function formatRowAsTextColumns_(sheet, rowNumber) {
  var textFields = DATE_FIELDS.concat(TIMESTAMP_FIELDS);
  for (var i = 0; i < textFields.length; i++) {
    var col = HEADERS.indexOf(textFields[i]) + 1;
    if (col > 0) {
      sheet.getRange(rowNumber, col).setNumberFormat('@');
    }
  }
}

function validateRecord_(record) {
  for (var i = 0; i < REQUIRED_FIELDS.length; i++) {
    var field = REQUIRED_FIELDS[i];
    if (!record[field]) {
      return 'Field "' + field + '" is required.';
    }
  }

  if (ALLOWED_STATUSES.indexOf(record.status) === -1) {
    return 'Invalid status "' + record.status + '". Allowed: ' + ALLOWED_STATUSES.join(', ') + '.';
  }

  if (record.source && ALLOWED_SOURCES.indexOf(record.source) === -1) {
    return 'Invalid source "' + record.source + '". Allowed: ' + ALLOWED_SOURCES.join(', ') + '.';
  }

  if (record.job_link && !isValidHttpUrl_(record.job_link)) {
    return 'Field "job_link" must be a valid http:// or https:// URL.';
  }

  if (record.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.contact_email)) {
    return 'Field "contact_email" must be a valid email address.';
  }

  for (var d = 0; d < DATE_FIELDS.length; d++) {
    var dateKey = DATE_FIELDS[d];
    if (record[dateKey] && !/^\d{4}-\d{2}-\d{2}$/.test(record[dateKey])) {
      return 'Field "' + dateKey + '" must use YYYY-MM-DD format.';
    }
  }

  return null;
}

function isValidHttpUrl_(value) {
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(value);
}

function normalizeInputValue_(value) {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).trim();
}

function toCellValue_(value) {
  var str = String(value === null || value === undefined ? '' : value);
  // Prevent Google Sheets from evaluating accidental leading formulas.
  if (str.charAt(0) === '=') {
    return "'" + str;
  }
  return str;
}

function verifyToken_(providedToken) {
  var expected = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
  if (!expected) {
    return {
      success: false,
      error: 'Server misconfigured: Script Property API_TOKEN is not set.',
    };
  }
  var candidate = String(providedToken || '');
  if (!constantTimeEqual_(candidate, expected)) {
    return { success: false, error: 'Unauthorized' };
  }
  return null;
}

function constantTimeEqual_(a, b) {
  if (a.length !== b.length) {
    return false;
  }
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getTimeZone_(sheet) {
  return sheet.getParent().getSpreadsheetTimeZone() || Session.getScriptTimeZone() || 'UTC';
}

function formatError_(err) {
  if (err && err.message) {
    return String(err.message);
  }
  return 'Unexpected server error.';
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
