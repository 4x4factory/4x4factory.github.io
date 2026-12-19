import {
  bookableDates,
  timeSlotsFor,
  normalizePhone,
  validateBooking,
  weekdayOf,
  type AvailabilityResponse,
  type BookingField,
  type BookingResponse,
  type FieldErrors,
} from '../../shared/booking';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const TIMEOUT_MS = 15_000;

function $<T extends HTMLElement>(root: ParentNode, sel: string): T {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal, redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function loadBlocked(api: string): Promise<string[]> {
  try {
    const res = await fetchJson<AvailabilityResponse>(`${api}?action=availability`);
    return Array.isArray(res.blocked) ? res.blocked : [];
  } catch {
    return []; // 휴무 목록을 못 받아도 폼은 사용 가능 (서버에서 다시 검사)
  }
}

function renderDates(container: HTMLElement, dates: string[]): void {
  container.replaceChildren(
    ...dates.map((d) => {
      const [, m, day] = d.split('-');
      const wd = weekdayOf(d);
      const label = document.createElement('label');
      label.className = 'chip chip--date';
      if (wd === 6) label.classList.add('chip--sat');
      label.innerHTML = `<input type="radio" name="date" value="${d}" />
        <span><small>${WEEKDAYS[wd]}</small><b>${Number(m)}/${Number(day)}</b></span>`;
      return label;
    }),
  );
}

function readForm(form: HTMLFormElement, startedAt: number): Record<string, unknown> {
  const fd = new FormData(form);
  const get = (k: string): string => {
    const v = fd.get(k);
    return typeof v === 'string' ? v : '';
  };
  return {
    name: get('name'),
    phone: get('phone'),
    vehicle: get('vehicle'),
    year: get('year'),
    date: get('date'),
    timeSlot: get('timeSlot'),
    serviceType: get('serviceType'),
    message: get('message'),
    consent: fd.get('consent') === 'on',
    website: get('website'),
    startedAt,
  };
}

function showErrors(form: HTMLFormElement, errors: FieldErrors): void {
  form.querySelectorAll<HTMLElement>('[data-error-for]').forEach((el) => {
    const field = el.dataset['errorFor'] as BookingField;
    const msg = errors[field] ?? '';
    el.textContent = msg;
    el.closest('.field')?.classList.toggle('field--invalid', msg !== '');
  });
  const first = (Object.keys(errors) as BookingField[])[0];
  if (first) form.querySelector<HTMLElement>(`[data-field="${first}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function formatPhoneInput(input: HTMLInputElement): void {
  const d = input.value.replace(/\D/g, '').slice(0, 11);
  input.value =
    d.length < 4 ? d : d.length < 8 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
}

export async function initBooking(form: HTMLFormElement): Promise<void> {
  const api = form.dataset['api'] ?? '';
  const startedAt = Date.now();
  const dateBox = $<HTMLElement>(form, '[data-dates]');
  const status = $<HTMLElement>(form, '[data-status]');
  const submit = $<HTMLButtonElement>(form, 'button[type="submit"]');
  const done = $<HTMLElement>(document, '[data-done]');

  let blocked: string[] = [];

  // 토요일을 고르면 오전 외 시간대를 막음
  const slotHint = $<HTMLElement>(form, '[data-slot-hint]');
  const slotInputs = [...form.querySelectorAll<HTMLInputElement>('input[name="timeSlot"]')];
  form.addEventListener('change', (ev) => {
    const t = ev.target;
    if (!(t instanceof HTMLInputElement) || t.name !== 'date') return;
    const allowed: readonly string[] = timeSlotsFor(t.value);
    for (const input of slotInputs) {
      input.disabled = !allowed.includes(input.value);
      if (input.disabled) input.checked = false;
    }
    slotHint.hidden = allowed.length === slotInputs.length;
  });

  const phone = $<HTMLInputElement>(form, 'input[name="phone"]');
  phone.addEventListener('input', () => formatPhoneInput(phone));
  phone.addEventListener('blur', () => {
    if (phone.value && !normalizePhone(phone.value)) showErrors(form, { phone: '휴대폰 번호를 정확히 입력해 주세요.' });
  });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    status.textContent = '';
    const data = readForm(form, startedAt);
    const check = validateBooking(data, blocked);
    if (!check.ok) {
      showErrors(form, check.fieldErrors);
      return;
    }
    showErrors(form, {});

    submit.disabled = true;
    submit.textContent = '보내는 중…';
    try {
      // text/plain으로 보내야 Apps Script가 처리하지 못하는 사전 요청(CORS preflight)이 생기지 않음
      const res = await fetchJson<BookingResponse>(api, { method: 'POST', body: JSON.stringify(check.value) });
      if (res.ok) {
        form.hidden = true;
        done.hidden = false;
        done.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (res.fieldErrors) showErrors(form, res.fieldErrors);
      status.textContent = res.error;
    } catch {
      status.textContent = '전송하지 못했습니다. 잠시 후 다시 시도하시거나 전화로 연락 주세요.';
    } finally {
      submit.disabled = false;
      submit.textContent = '예약 요청 보내기';
    }
  });

  // 제출 처리기를 먼저 붙인 뒤에 휴무 목록을 불러옴. 버튼은 날짜가 표시된 다음에 풀어 줌
  blocked = await loadBlocked(api);
  renderDates(dateBox, bookableDates(blocked));
  submit.disabled = false;
}
