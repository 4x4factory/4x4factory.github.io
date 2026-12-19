// 예약 데이터 형식과 검증 규칙.
// 홈페이지(src/scripts/booking.ts)와 Apps Script(gas/src/main.ts)가 함께 사용합니다.
// 브라우저 전용 API나 Apps Script 전용 API를 쓰지 마세요.

export const VEHICLES = ['랭글러 JL', '랭글러 JK', '랭글러 TJ/YJ', '글래디에이터', '기타 4WD'] as const;

export const SERVICE_TYPES = [
  '정기 정비·소모품',
  '4WD 구동계',
  '리프트업·서스펜션',
  '타이어·휠',
  '오프로드 튜닝',
  '점검·상담',
  '기타',
] as const;

// 영업시간: 월–금 09–18시, 토 09–12시, 일 휴무 (src/data/shop.ts와 맞출 것)
export const TIME_SLOTS = ['오전 (9–12시)', '오후 (13–16시)', '늦은 오후 (16–18시)'] as const;

/** 토요일은 12시까지라 오전만 */
export const SATURDAY_TIME_SLOTS: readonly TimeSlot[] = ['오전 (9–12시)'];

/**
 * 예전 시간대 이름 → 새 이름. 홈페이지와 Apps Script 중 한쪽만 먼저 바뀌어도 예약이 실패하지 않게 함.
 * 둘 다 새 버전으로 배포된 뒤에는 지워도 됨.
 */
const LEGACY_TIME_SLOTS: Readonly<Record<string, TimeSlot>> = {
  '오전 (10–12시)': '오전 (9–12시)',
  '늦은 오후 (16시 이후)': '늦은 오후 (16–18시)',
};

/** 0 = 일요일. 정기 휴무 요일 */
export const CLOSED_WEEKDAYS: readonly number[] = [0];

/** 오늘로부터 며칠 뒤까지 예약 요청을 받을지 */
export const BOOKING_WINDOW_DAYS = 30;

/** 같은 연락처로 다시 요청할 수 있기까지 (초) */
export const RESUBMIT_COOLDOWN_SEC = 10 * 60;

/** 폼을 연 뒤 이보다 빨리 제출하면 자동 입력(봇)으로 봄 (밀리초) */
export const MIN_FILL_MS = 3000;

export const LIMITS = {
  name: 20,
  year: 4,
  message: 1000,
} as const;

export type Vehicle = (typeof VEHICLES)[number];
export type ServiceType = (typeof SERVICE_TYPES)[number];
export type TimeSlot = (typeof TIME_SLOTS)[number];

/** 홈페이지 → Apps Script로 보내는 내용 */
export interface BookingRequest {
  name: string;
  phone: string;
  vehicle: Vehicle;
  year: string;
  /** YYYY-MM-DD */
  date: string;
  timeSlot: TimeSlot;
  serviceType: ServiceType;
  message: string;
  consent: boolean;
  /** 사람에게는 보이지 않는 함정 칸. 값이 있으면 봇 */
  website: string;
  /** 폼을 연 시각 (Date.now()) */
  startedAt: number;
}

export type BookingField = Exclude<keyof BookingRequest, 'website' | 'startedAt'>;
export type FieldErrors = Partial<Record<BookingField, string>>;

export type BookingResponse =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: FieldErrors };

export interface AvailabilityResponse {
  ok: true;
  /** 사장님이 시트 '휴무' 탭에 적은 날짜들 (YYYY-MM-DD) */
  blocked: string[];
}

// ---------- 날짜 (한국 시간 기준) ----------

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 한국 시간 기준 오늘 (YYYY-MM-DD) */
export function todayKST(now: number = Date.now()): string {
  return new Date(now + KST_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function weekdayOf(isoDate: string): number {
  return new Date(`${isoDate}T00:00:00Z`).getUTCDay();
}

/** 시간대 → 시작·끝 시각 (캘린더 일정용, 24시간제) */
const SLOT_HOURS: Readonly<Record<TimeSlot, readonly [number, number]>> = {
  '오전 (9–12시)': [9, 12],
  '오후 (13–16시)': [13, 16],
  '늦은 오후 (16–18시)': [16, 18],
};

/** 시간대 이름(예전 이름 포함)으로 시작·끝 시각을 찾음. 모르는 이름이면 null */
export function slotHours(slot: string): readonly [number, number] | null {
  const name = LEGACY_TIME_SLOTS[slot] ?? slot;
  return includes(TIME_SLOTS, name) ? SLOT_HOURS[name] : null;
}

/** 그 날짜에 고를 수 있는 시간대 */
export function timeSlotsFor(isoDate: string): readonly TimeSlot[] {
  return weekdayOf(isoDate) === 6 ? SATURDAY_TIME_SLOTS : TIME_SLOTS;
}

/** 예약 요청 가능한 날짜 목록 (내일부터 BOOKING_WINDOW_DAYS일, 정기 휴무·지정 휴무 제외) */
export function bookableDates(blocked: readonly string[], now: number = Date.now()): string[] {
  const today = todayKST(now);
  const blockedSet = new Set(blocked);
  const out: string[] = [];
  for (let i = 1; i <= BOOKING_WINDOW_DAYS; i++) {
    const d = addDays(today, i);
    if (!CLOSED_WEEKDAYS.includes(weekdayOf(d)) && !blockedSet.has(d)) out.push(d);
  }
  return out;
}

// ---------- 검증 ----------

/** 숫자만 남긴 휴대폰 번호. 형식이 틀리면 null */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  return /^01[016789]\d{7,8}$/.test(digits) ? digits : null;
}

export function formatPhone(digits: string): string {
  return digits.length === 11
    ? `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
    : `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function includes<T extends string>(list: readonly T[], v: unknown): v is T {
  return typeof v === 'string' && (list as readonly string[]).includes(v);
}

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

export type ValidationResult =
  | { ok: true; value: BookingRequest }
  | { ok: false; fieldErrors: FieldErrors };

/**
 * 받은 값을 검사하고 정리합니다. 사이트(제출 전)와 Apps Script(저장 전) 양쪽에서 같은 규칙으로 실행됩니다.
 * blocked: 지정 휴무 날짜 (모르면 빈 배열)
 */
export function validateBooking(
  input: unknown,
  blocked: readonly string[] = [],
  now: number = Date.now(),
): ValidationResult {
  const o = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const e: FieldErrors = {};

  const name = str(o['name']);
  if (!name) e.name = '이름을 입력해 주세요.';
  else if (name.length > LIMITS.name) e.name = `이름은 ${LIMITS.name}자 이내로 입력해 주세요.`;

  const phone = normalizePhone(str(o['phone']));
  if (!phone) e.phone = '휴대폰 번호를 정확히 입력해 주세요. (예: 010-1234-5678)';

  const vehicle = o['vehicle'];
  if (!includes(VEHICLES, vehicle)) e.vehicle = '차종을 선택해 주세요.';

  const year = str(o['year']);
  if (year && !/^(19|20)\d{2}$/.test(year)) e.year = '연식은 4자리 연도로 입력해 주세요. (예: 2021)';

  const date = str(o['date']);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) e.date = '희망 날짜를 선택해 주세요.';
  else if (!bookableDates(blocked, now).includes(date)) e.date = '선택한 날짜는 예약할 수 없습니다. 다른 날짜를 선택해 주세요.';

  const rawSlot = o['timeSlot'];
  const timeSlot = typeof rawSlot === 'string' ? (LEGACY_TIME_SLOTS[rawSlot] ?? rawSlot) : rawSlot;
  if (!includes(TIME_SLOTS, timeSlot)) e.timeSlot = '희망 시간대를 선택해 주세요.';
  else if (!e.date && !timeSlotsFor(date).includes(timeSlot)) e.timeSlot = '토요일은 오전(9–12시)만 예약할 수 있습니다.';

  const serviceType = o['serviceType'];
  if (!includes(SERVICE_TYPES, serviceType)) e.serviceType = '작업 종류를 선택해 주세요.';

  const message = str(o['message']);
  if (message.length > LIMITS.message) e.message = `내용은 ${LIMITS.message}자 이내로 입력해 주세요.`;

  if (o['consent'] !== true) e.consent = '개인정보 수집·이용에 동의해 주세요.';

  if (Object.keys(e).length > 0 || !phone || !includes(VEHICLES, vehicle) || !includes(TIME_SLOTS, timeSlot) || !includes(SERVICE_TYPES, serviceType)) {
    return { ok: false, fieldErrors: e };
  }

  return {
    ok: true,
    value: {
      name,
      phone,
      vehicle,
      year,
      date,
      timeSlot,
      serviceType,
      message,
      consent: true,
      website: str(o['website']),
      startedAt: typeof o['startedAt'] === 'number' ? o['startedAt'] : 0,
    },
  };
}
