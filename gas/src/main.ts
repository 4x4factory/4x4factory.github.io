// 포바이포팩토리 예약 백엔드 (Google Apps Script 웹앱, 구글 시트에 연결된 스크립트)
//
// GET  ?action=availability  → 지정 휴무 날짜 목록
// POST (본문: BookingRequest JSON, Content-Type: text/plain) → 시트에 예약 요청 저장 + 메일 알림
//
// 시트 편집 → onBookingEdit: 상태를 '확정'으로 바꾸면 구글 캘린더에 일정 생성, '취소'·'요청'이면 삭제
//
// 처음 한 번: 편집기에서 setup 실행 (시트 탭·머리글·자동 정리·캘린더 연동 트리거 생성)

import {
  MIN_FILL_MS,
  RESUBMIT_COOLDOWN_SEC,
  formatPhone,
  slotHours,
  todayKST,
  validateBooking,
  type AvailabilityResponse,
  type BookingRequest,
  type BookingResponse,
} from '../../shared/booking';

const TZ = 'Asia/Seoul';
const BOOKING_SHEET = '예약';
const BLOCKED_SHEET = '휴무';
const STATUSES = ['요청', '확정', '완료', '취소'];
const RETENTION_DAYS = 365;

const BOOKING_HEADERS = [
  '접수시각',
  '상태',
  '희망일',
  '희망시간대',
  '이름',
  '연락처',
  '차종',
  '연식',
  '작업종류',
  '상세내용',
  '개인정보동의',
  '관리메모',
  '일정ID',
];

/** 예약 시트 열 번호 (1부터) — BOOKING_HEADERS 순서와 같아야 함 */
const COL = {
  status: 2,
  date: 3,
  slot: 4,
  name: 5,
  phone: 6,
  vehicle: 7,
  year: 8,
  service: 9,
  message: 10,
  eventId: 13,
} as const;

// ---------- 웹앱 진입점 ----------

// e는 웹 요청일 때만 들어옵니다. 편집기에서 직접 실행하면 undefined입니다.
export function doGet(e?: GoogleAppsScript.Events.DoGet): GoogleAppsScript.Content.TextOutput {
  if (e?.parameter?.['action'] === 'availability') {
    const res: AvailabilityResponse = { ok: true, blocked: readBlockedDates() };
    return json(res);
  }
  return json({ ok: false, error: 'unknown action' });
}

export function doPost(e?: GoogleAppsScript.Events.DoPost): GoogleAppsScript.Content.TextOutput {
  try {
    return json(handleBooking(e?.postData?.contents ?? ''));
  } catch (err) {
    console.error(err);
    return json(fail('일시적인 오류로 접수하지 못했습니다. 전화로 연락 부탁드립니다.'));
  }
}

function handleBooking(body: string): BookingResponse {
  let input: unknown;
  try {
    input = JSON.parse(body);
  } catch {
    return fail('잘못된 요청입니다.');
  }

  const result = validateBooking(input, readBlockedDates());
  if (!result.ok) return { ok: false, error: '입력 내용을 확인해 주세요.', fieldErrors: result.fieldErrors };
  const b = result.value;

  // 봇: 함정 칸이 채워졌거나 너무 빨리 제출됨 → 저장하지 않고 성공처럼 응답
  if (b.website !== '') return { ok: true };
  if (!b.startedAt || Date.now() - b.startedAt < MIN_FILL_MS) return { ok: true };

  // 같은 번호로 연속 제출 제한
  const cache = CacheService.getScriptCache();
  const cacheKey = `phone:${b.phone}`;
  if (cache.get(cacheKey)) {
    return fail('방금 접수된 요청이 있습니다. 확인 후 연락드릴게요. 급하시면 전화 주세요.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10_000);
  try {
    bookingSheet().appendRow(toRow(b));
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  cache.put(cacheKey, '1', RESUBMIT_COOLDOWN_SEC);

  try {
    notifyOwner(b);
  } catch (err) {
    // 메일이 실패해도 예약은 시트에 저장됐으므로 고객에게는 성공으로 응답
    console.error('notify failed', err);
  }
  return { ok: true };
}

// ---------- 시트 ----------

function spreadsheet(): GoogleAppsScript.Spreadsheet.Spreadsheet {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function bookingSheet(): GoogleAppsScript.Spreadsheet.Sheet {
  const sheet = spreadsheet().getSheetByName(BOOKING_SHEET);
  if (!sheet) throw new Error(`'${BOOKING_SHEET}' 시트가 없습니다. setup을 먼저 실행하세요.`);
  return sheet;
}

/** 시트에 수식으로 해석될 수 있는 값(=, +, -, @ 로 시작)은 글자로 저장 */
function safe(v: string): string {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

function toRow(b: BookingRequest): string[] {
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
  return [
    now,
    '요청',
    `'${b.date}`, // 날짜 자동 변환 방지
    b.timeSlot,
    safe(b.name),
    `'${formatPhone(b.phone)}`,
    b.vehicle,
    safe(b.year),
    b.serviceType,
    safe(b.message),
    `동의 (${now})`,
    '',
    '',
  ];
}

function readBlockedDates(): string[] {
  const sheet = spreadsheet().getSheetByName(BLOCKED_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const today = todayKST();
  return sheet
    .getRange(2, 1, sheet.getLastRow() - 1, 1)
    .getValues()
    .map(([v]) => (v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v).trim()))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= today);
}

// ---------- 알림 ----------

function notifyOwner(b: BookingRequest): void {
  const to = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL') ?? Session.getEffectiveUser().getEmail();
  if (!to) return;
  const lines = [
    '홈페이지로 새 예약 요청이 들어왔습니다.',
    '',
    `희망일: ${b.date} ${b.timeSlot}`,
    `이름: ${b.name}`,
    `연락처: ${formatPhone(b.phone)}`,
    `차종: ${b.vehicle}${b.year ? ` (${b.year})` : ''}`,
    `작업: ${b.serviceType}`,
    '',
    b.message || '(상세 내용 없음)',
    '',
    `시트 열기: ${spreadsheet().getUrl()}`,
  ];
  MailApp.sendEmail({
    to,
    subject: `[예약 요청] ${b.date} ${b.name} · ${b.serviceType}`,
    body: lines.join('\n'),
  });
}

// ---------- 구글 캘린더 연동 ----------

/**
 * 예약 시트를 손으로 고칠 때 실행 (설치형 onEdit 트리거, setup이 만듦).
 * 상태·희망일·희망시간대 열이 바뀐 줄만 캘린더와 맞춥니다.
 */
export function onBookingEdit(e?: GoogleAppsScript.Events.SheetsOnEdit): void {
  if (!e) return;
  const range = e.range;
  const sheet = range.getSheet();
  if (sheet.getName() !== BOOKING_SHEET) return;
  const firstCol = range.getColumn();
  const lastCol = firstCol + range.getNumColumns() - 1;
  if (lastCol < COL.status || firstCol > COL.slot) return;

  const lock = LockService.getScriptLock();
  lock.waitLock(10_000);
  try {
    const firstRow = Math.max(2, range.getRow());
    const lastRow = range.getRow() + range.getNumRows() - 1;
    for (let row = firstRow; row <= lastRow; row++) {
      try {
        syncCalendar(sheet, row);
      } catch (err) {
        console.error(`calendar sync failed (row ${row})`, err);
      }
    }
  } finally {
    lock.releaseLock();
  }
}

function syncCalendar(sheet: GoogleAppsScript.Spreadsheet.Sheet, row: number): void {
  const v = sheet.getRange(row, 1, 1, COL.eventId).getValues()[0] ?? [];
  const cell = (c: number): unknown => v[c - 1];
  const status = String(cell(COL.status) ?? '').trim();
  const eventIdCell = sheet.getRange(row, COL.eventId);
  const eventId = String(cell(COL.eventId) ?? '').trim();
  const calendar = CalendarApp.getDefaultCalendar();
  const existing = eventId ? calendar.getEventById(eventId) : null;

  // 완료: 기록으로 남겨 둠
  if (status === '완료') return;

  // 요청으로 되돌리거나 취소: 일정 삭제
  if (status !== '확정') {
    if (existing) existing.deleteEvent();
    if (eventId) eventIdCell.setValue('');
    return;
  }

  // 확정: 시간 계산
  const time = eventTime(cell(COL.date), String(cell(COL.slot) ?? ''));
  if (!time) {
    // 날짜·시간대를 읽을 수 없으면 관리자가 알 수 있게 표시만 함
    eventIdCell.setValue('날짜·시간대 확인 필요');
    return;
  }

  if (existing) {
    existing.setTime(time.start, time.end); // 희망일·시간대를 바꾼 경우 일정도 옮김
    return;
  }

  const name = String(cell(COL.name) ?? '');
  const service = String(cell(COL.service) ?? '');
  const year = String(cell(COL.year) ?? '');
  const message = String(cell(COL.message) ?? '');
  const event = calendar.createEvent(`[예약] ${name} · ${service}`, time.start, time.end, {
    description: [
      `연락처: ${String(cell(COL.phone) ?? '')}`,
      `차종: ${String(cell(COL.vehicle) ?? '')}${year ? ` (${year})` : ''}`,
      `작업: ${service}`,
      '',
      message || '(상세 내용 없음)',
      '',
      `예약 시트: ${spreadsheet().getUrl()}#gid=${sheet.getSheetId()}&range=A${row}`,
    ].join('\n'),
  });
  eventIdCell.setValue(event.getId());
}

/** 시트의 희망일(글자 또는 날짜) + 시간대 → 한국 시간 시작·끝 */
function eventTime(dateCell: unknown, slot: string): { start: Date; end: Date } | null {
  const date =
    dateCell instanceof Date ? Utilities.formatDate(dateCell, TZ, 'yyyy-MM-dd') : String(dateCell ?? '').trim();
  const hours = slotHours(slot.trim());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !hours) return null;
  const at = (h: number): Date => new Date(`${date}T${String(h).padStart(2, '0')}:00:00+09:00`);
  return { start: at(hours[0]), end: at(hours[1]) };
}

// ---------- 관리용 (편집기에서 실행) ----------

/** 처음 한 번 실행: 탭·머리글·상태 드롭다운·자동 정리 트리거·캘린더 연동 트리거 생성 (다시 실행해도 안전) */
export function setup(): void {
  const ss = spreadsheet();
  ss.setSpreadsheetTimeZone(TZ);

  const booking = ss.getSheetByName(BOOKING_SHEET) ?? ss.insertSheet(BOOKING_SHEET);
  booking.getRange(1, 1, 1, BOOKING_HEADERS.length).setValues([BOOKING_HEADERS]).setFontWeight('bold');
  booking.setFrozenRows(1);
  booking
    .getRange(2, 2, booking.getMaxRows() - 1, 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build());

  const blocked = ss.getSheetByName(BLOCKED_SHEET) ?? ss.insertSheet(BLOCKED_SHEET);
  blocked.getRange(1, 1, 1, 2).setValues([['날짜 (YYYY-MM-DD)', '사유 (선택)']]).setFontWeight('bold');
  blocked.setFrozenRows(1);

  const triggers = ScriptApp.getProjectTriggers();
  if (!triggers.some((t) => t.getHandlerFunction() === 'purgeOld')) {
    ScriptApp.newTrigger('purgeOld').timeBased().everyDays(1).atHour(4).create();
  }
  if (!triggers.some((t) => t.getHandlerFunction() === 'onBookingEdit')) {
    ScriptApp.newTrigger('onBookingEdit').forSpreadsheet(ss).onEdit().create();
  }
  // 캘린더 권한을 여기서 미리 받아 둠 (처음 실행할 때 허용 창이 뜸)
  CalendarApp.getDefaultCalendar();
}

/** 개인정보 보유기간이 지난 예약(접수 후 RETENTION_DAYS일)과 그 캘린더 일정 삭제. 매일 자동 실행 */
export function purgeOld(): void {
  const sheet = bookingSheet();
  const last = sheet.getLastRow();
  if (last < 2) return;
  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const values = sheet.getRange(2, 1, last - 1, COL.eventId).getValues();
  const calendar = CalendarApp.getDefaultCalendar();
  // 아래에서부터 지워야 행 번호가 밀리지 않음
  for (let i = values.length - 1; i >= 0; i--) {
    const v = values[i]?.[0];
    const t = v instanceof Date ? v.getTime() : Date.parse(String(v).replace(' ', 'T') + '+09:00');
    if (Number.isNaN(t) || t >= cutoff) continue;
    const eventId = String(values[i]?.[COL.eventId - 1] ?? '').trim();
    if (eventId) {
      try {
        calendar.getEventById(eventId)?.deleteEvent();
      } catch (err) {
        console.error('event delete failed', err);
      }
    }
    sheet.deleteRow(i + 2);
  }
}

// ---------- 공통 ----------

function fail(error: string): BookingResponse {
  return { ok: false, error };
}

function json(data: unknown): GoogleAppsScript.Content.TextOutput {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
