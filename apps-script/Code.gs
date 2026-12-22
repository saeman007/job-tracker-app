/**
 * Job Tracker — Hardened Google Apps Script Backend
 * Bound to a Google Sheet containing a tab named "Jobs".
 *
 * Required Script Properties:
 *   GOOGLE_CLIENT_ID  OAuth 2.0 Web Client ID (must match the ID token's "aud" claim)
 *   ALLOWED_EMAIL     Exact Google account email permitted to access this tracker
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

var IMMUTABLE_FIELDS = ['id', 'created_at', 'updated_at'];

var EDITABLE_FIELDS = [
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
];

var REQUIRED_FIELDS = ['company', 'role', 'status'];
var ALLOWED_STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected', 'Ghosted'];
var ALLOWED_SOURCES = ['LinkedIn', 'Naukri', 'Company Site', 'Referral', 'Other'];
var DATE_FIELDS = ['applied_date', 'follow_up_date'];
var TIMESTAMP_FIELDS = ['created_at', 'updated_at'];

var MAX_LENGTHS = {
  company: 150,
  role: 150,
  location: 150,
  job_link: 2000,
  source: 50,
  status: 30,
  applied_date: 10,
  salary: 100,
  contact_person: 120,
  contact_email: 254,
  follow_up_date: 10,
  notes: 4000,
};

var MAX_TOKEN_LENGTH = 4096;
var MAX_BODY_LENGTH = 20000;
var LOCK_TIMEOUT_MS = 15000;
var TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo?id_token=';
var VALID_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

// Rate limiting thresholds (fixed window via CacheService).
var GLOBAL_RATE_LIMIT = { limit: 120, windowSec: 60 };
var USER_RATE_LIMIT = { limit: 60, windowSec: 60 };
var WRITE_RATE_LIMIT = { limit: 30, windowSec: 60 };

/**
 * Handles GET requests.
 * Supported: ?action=list&token=<GOOGLE_ID_TOKEN>
 * Note: The frontend prefers POST for "list" so ID tokens stay out of URL logs.
 */
function doGet(e) {
  try {
    var globalLimitError = checkRateLimit_(
      'global',
      'all',
      GLOBAL_RATE_LIMIT.limit,
      GLOBAL_RATE_LIMIT.windowSec
    );
    if (globalLimitError) {
      return jsonResponse_(globalLimitError);
    }

    var params = (e && e.parameter) || {};
    var auth = verifyIdToken_(params.token);
    if (!auth.ok) {
      return jsonResponse_({ success: false, error: auth.error, code: auth.code });
    }

    var userLimitError = checkRateLimit_(
      'user',
      hashShort_(auth.email),
      USER_RATE_LIMIT.limit,
      USER_RATE_LIMIT.windowSec
    );
    if (userLimitError) {
      return jsonResponse_(userLimitError);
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
 * Supported actions: "list" | "create" | "update" | "delete"
 */
function doPost(e) {
  var lock = null;
  try {
    var globalLimitError = checkRateLimit_(
      'global',
      'all',
      GLOBAL_RATE_LIMIT.limit,
      GLOBAL_RATE_LIMIT.windowSec
    );
    if (globalLimitError) {
      return jsonResponse_(globalLimitError);
    }

    var rawBody = e && e.postData && e.postData.contents;
    if (!rawBody) {
      return jsonResponse_({ success: false, error: 'Empty request body.' });
    }
    if (rawBody.length > MAX_BODY_LENGTH) {
      return jsonResponse_({ success: false, error: 'Request payload is too large.' });
    }

    var payload;
    try {
      payload = JSON.parse(rawBody);
    } catch (_parseErr) {
      return jsonResponse_({ success: false, error: 'Invalid JSON body.' });
    }

    if (!isPlainObject_(payload)) {
      return jsonResponse_({ success: false, error: 'Request body must be a JSON object.' });
    }

    var auth = verifyIdToken_(payload.token);
    if (!auth.ok) {
      return jsonResponse_({ success: false, error: auth.error, code: auth.code });
    }

    var userKey = hashShort_(auth.email);
    var userLimitError = checkRateLimit_(
      'user',
      userKey,
      USER_RATE_LIMIT.limit,
      USER_RATE_LIMIT.windowSec
    );
    if (userLimitError) {
      return jsonResponse_(userLimitError);
    }

    var action = String(payload.action || '').trim();
    if (action === 'list') {
      var listSheet = getJobsSheet_();
      var records = readAllRecords_(listSheet);
      return jsonResponse_({ success: true, data: records });
    }

    if (action !== 'create' && action !== 'update' && action !== 'delete') {
      return jsonResponse_({
        success: false,
        error: 'Unsupported action. Use "list", "create", "update", or "delete".',
      });
    }

    var writeLimitError = checkRateLimit_(
      'write',
      userKey,
      WRITE_RATE_LIMIT.limit,
      WRITE_RATE_LIMIT.windowSec
    );
    if (writeLimitError) {
      return jsonResponse_(writeLimitError);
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
      return jsonResponse_(handleCreate_(sheet, payload.data));
    }
    if (action === 'update') {
      var updateId = payload.id || (payload.data && payload.data.id) || '';
      return jsonResponse_(handleUpdate_(sheet, updateId, payload.data));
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

/**
 * Verifies a Google Sign-In ID token via Google's tokeninfo endpoint.
 * Enforces aud === GOOGLE_CLIENT_ID, valid issuer, unexpired exp,
 * email_verified === true, and email === ALLOWED_EMAIL.
 */
function verifyIdToken_(rawToken) {
  var props = PropertiesService.getScriptProperties();
  var expectedClientId = String(props.getProperty('GOOGLE_CLIENT_ID') || '').trim();
  var allowedEmail = String(props.getProperty('ALLOWED_EMAIL') || '').trim().toLowerCase();

  if (!expectedClientId || !allowedEmail) {
    return {
      ok: false,
      code: 'SERVER_MISCONFIGURED',
      error: 'Server misconfigured: Set GOOGLE_CLIENT_ID and ALLOWED_EMAIL in Script Properties.',
    };
  }

  var token = String(rawToken || '').trim();
  if (!token) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'Unauthorized: Missing Google ID token.' };
  }
  if (token.length > MAX_TOKEN_LENGTH) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'Unauthorized: Invalid token.' };
  }
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'Unauthorized: Malformed token.' };
  }

  var response;
  try {
    response = UrlFetchApp.fetch(TOKENINFO_URL + encodeURIComponent(token), {
      method: 'get',
      muteHttpExceptions: true,
    });
  } catch (_fetchErr) {
    return {
      ok: false,
      code: 'AUTH_UNAVAILABLE',
      error: 'Unable to verify sign-in token right now. Please try again.',
    };
  }

  if (response.getResponseCode() !== 200) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'Unauthorized: Invalid or expired token.' };
  }

  var info;
  try {
    info = JSON.parse(response.getContentText());
  } catch (_jsonErr) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'Unauthorized: Invalid tokeninfo response.' };
  }

  if (!isPlainObject_(info)) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'Unauthorized: Invalid tokeninfo response.' };
  }

  var issuer = String(info.iss || '');
  if (VALID_ISSUERS.indexOf(issuer) === -1) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'Unauthorized: Invalid token issuer.' };
  }

  var aud = String(info.aud || '').trim();
  if (!constantTimeEqual_(aud, expectedClientId)) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'Unauthorized: Invalid token audience.' };
  }

  var expSeconds = Number(info.exp);
  if (!isFinite(expSeconds) || expSeconds * 1000 <= Date.now()) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'Unauthorized: Token expired.' };
  }

  // Google's tokeninfo endpoint returns email_verified as string "true" (or boolean true).
  var emailVerified = info.email_verified === true || info.email_verified === 'true';
  if (!emailVerified) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'Unauthorized: Email is not verified.' };
  }

  var tokenEmail = String(info.email || '').trim().toLowerCase();
  if (!tokenEmail || !constantTimeEqual_(tokenEmail, allowedEmail)) {
    return { ok: false, code: 'UNAUTHORIZED', error: 'Unauthorized: Account not allowed.' };
  }

  return { ok: true, email: tokenEmail, sub: String(info.sub || '') };
}

/**
 * Fixed-window rate limiter backed by CacheService.
 * Note: Apps Script does not expose caller IP, so pre-auth throttling is global
 * and post-auth throttling is scoped per verified email hash.
 */
function checkRateLimit_(scope, key, limit, windowSec) {
  try {
    var cache = CacheService.getScriptCache();
    var bucket = Math.floor(Date.now() / (windowSec * 1000));
    var cacheKey = 'rl:' + scope + ':' + key + ':' + bucket;
    var current = Number(cache.get(cacheKey) || '0');
    if (isNaN(current)) {
      current = 0;
    }

    if (current >= limit) {
      return {
        success: false,
        code: 'RATE_LIMITED',
        error: 'Too many requests. Please wait a moment and try again.',
      };
    }

    cache.put(cacheKey, String(current + 1), windowSec + 5);
    return null;
  } catch (_cacheErr) {
    // Fail open on transient cache errors so the owner is not locked out.
    return null;
  }
}

function handleCreate_(sheet, input) {
  if (!isPlainObject_(input)) {
    return { success: false, error: 'Missing job data.' };
  }

  var unknownKey = findUnknownKey_(input);
  if (unknownKey) {
    return { success: false, error: 'Unexpected field "' + unknownKey + '".' };
  }

  var record = {};
  for (var i = 0; i < EDITABLE_FIELDS.length; i++) {
    var key = EDITABLE_FIELDS[i];
    var normalized = normalizeInputValue_(input[key]);
    if (normalized === null) {
      return { success: false, error: 'Field "' + key + '" must be a string.' };
    }
    record[key] = normalized;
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
  formatRowAsTextColumns_(sheet, targetRow);
  range.setValues([rowValues]);

  return { success: true, data: record };
}

function handleUpdate_(sheet, id, input) {
  var targetId = String(id || '').trim();
  if (!targetId || targetId.length > 64) {
    return { success: false, error: 'Invalid or missing job id.' };
  }
  if (!isPlainObject_(input)) {
    return { success: false, error: 'Missing update data.' };
  }

  var unknownKey = findUnknownKey_(input);
  if (unknownKey) {
    return { success: false, error: 'Unexpected field "' + unknownKey + '".' };
  }

  var match = findRowById_(sheet, targetId);
  if (!match) {
    return { success: false, error: 'Job not found.' };
  }

  var timeZone = getTimeZone_(sheet);
  var merged = rowToObject_(match.values, timeZone);

  for (var i = 0; i < EDITABLE_FIELDS.length; i++) {
    var key = EDITABLE_FIELDS[i];
    if (Object.prototype.hasOwnProperty.call(input, key)) {
      var normalized = normalizeInputValue_(input[key]);
      if (normalized === null) {
        return { success: false, error: 'Field "' + key + '" must be a string.' };
      }
      merged[key] = normalized;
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
  if (!targetId || targetId.length > 64) {
    return { success: false, error: 'Invalid or missing job id.' };
  }

  var match = findRowById_(sheet, targetId);
  if (!match) {
    return { success: false, error: 'Job not found.' };
  }

  sheet.deleteRow(match.rowNumber);
  return { success: true, data: { id: targetId } };
}

function findUnknownKey_(obj) {
  var keys = Object.keys(obj);
  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    if (EDITABLE_FIELDS.indexOf(key) === -1 && IMMUTABLE_FIELDS.indexOf(key) === -1) {
      return key;
    }
  }
  return null;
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
  for (var r = 0; r < REQUIRED_FIELDS.length; r++) {
    var reqField = REQUIRED_FIELDS[r];
    if (!record[reqField]) {
      return 'Field "' + reqField + '" is required.';
    }
  }

  for (var i = 0; i < EDITABLE_FIELDS.length; i++) {
    var field = EDITABLE_FIELDS[i];
    var maxLen = MAX_LENGTHS[field];
    if (maxLen && record[field].length > maxLen) {
      return 'Field "' + field + '" exceeds maximum length of ' + maxLen + ' characters.';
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
    if (record[dateKey] && !isValidIsoDate_(record[dateKey])) {
      return 'Field "' + dateKey + '" must be a valid YYYY-MM-DD date.';
    }
  }

  return null;
}

function isValidHttpUrl_(value) {
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(value);
}

function isValidIsoDate_(value) {
  var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  var year = Number(match[1]);
  var month = Number(match[2]);
  var day = Number(match[3]);
  var check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

function isPlainObject_(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeInputValue_(value) {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'object' || typeof value === 'function') {
    return null;
  }
  return String(value).trim();
}

/**
 * Escapes spreadsheet formula injection by prefixing values starting with
 * =, +, -, @, tab, or carriage return with a single apostrophe.
 */
function toCellValue_(value) {
  var str = String(value === null || value === undefined ? '' : value);
  if (str && /^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function hashShort_(value) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(value));
  var hex = '';
  for (var i = 0; i < 8; i++) {
    var b = (bytes[i] + 256) % 256;
    hex += (b < 16 ? '0' : '') + b.toString(16);
  }
  return hex;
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
