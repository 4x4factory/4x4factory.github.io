// 샵 기본 정보. 모든 페이지가 이 파일을 사용합니다.
// TODO 표시는 사장님 확인 후 실제 값으로 바꿀 항목입니다.

export interface Service {
  readonly title: string;
  readonly description: string;
}

export interface OpeningHours {
  readonly days: string;
  readonly hours: string;
}

/** 검색엔진용 영업시간 (schema.org OpeningHoursSpecification) */
export interface OpeningHoursSpec {
  readonly dayOfWeek: readonly string[];
  readonly opens: string;
  readonly closes: string;
}

export const shop = {
  name: '포바이포팩토리',
  nameEn: '4x4 Factory',
  tagline: '랭글러·4WD 정비 & 튜닝 전문',
  description:
    '경기도 광주시 초월읍의 랭글러·4WD 정비 및 튜닝 전문샵. 정비, 리프트업, 타이어 교체와 휠 밸런스, 오프로드 튜닝까지.',
  phone: '010-6732-8290',
  address: '경기도 광주시 초월읍 신월길 27',
  instagram: 'https://www.instagram.com/4x4.factory/',
  naverMap: 'https://map.naver.com/p/search/' + encodeURIComponent('경기도 광주시 초월읍 신월길 27'),
  kakaoMap: 'https://map.kakao.com/link/search/' + encodeURIComponent('경기도 광주시 초월읍 신월길 27'),
  // 영업시간을 바꾸면 아래 hoursSpec과 shared/booking.ts의 예약 시간대도 같이 맞춰 주세요.
  hours: [
    { days: '월–금', hours: '09:00 – 18:00' },
    { days: '토', hours: '09:00 – 12:00' },
    { days: '일', hours: '휴무' },
  ] satisfies readonly OpeningHours[],
  hoursSpec: [
    { dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '18:00' },
    { dayOfWeek: ['Saturday'], opens: '09:00', closes: '12:00' },
  ] satisfies readonly OpeningHoursSpec[],
  /** 사업자 정보 (푸터 표기) */
  business: {
    name: '포바이포 팩토리',
    owner: '전승헌',
    registrationNumber: '746-08-02148',
  },
  // TODO: 주차 안내 문구 (예: '매장 앞 2대 주차 가능'). 비워 두면 오시는 길 페이지에 표시하지 않음
  parking: undefined as string | undefined,
  notice: '출장 작업이 잦아 매장이 비는 날이 있습니다. 방문 전 꼭 전화로 확인해 주세요.',
  // TODO: 실제 서비스 메뉴로 교체
  services: [
    { title: '랭글러 정비', description: '엔진오일·소모품부터 하체·구동계 점검까지 랭글러에 맞춘 정비' },
    { title: '4WD 정비', description: '트랜스퍼, 액슬, 디퍼렌셜 등 4륜 구동계 전문 정비' },
    { title: '리프트업 & 서스펜션', description: '주행 목적에 맞는 리프트 킷, 쇼바, 스프링 세팅' },
    { title: '타이어 & 휠 밸런스', description: '오프로드 타이어 교체, 휠 얼라인먼트와 밸런스' },
    { title: '오프로드 튜닝', description: '범퍼, 윈치, 락커, 언더가드 등 오프로드 장비 장착' },
    { title: '점검 & 상담', description: '증상 점검과 튜닝 방향 상담' },
  ] satisfies readonly Service[],
} as const;

export const telHref = `tel:${shop.phone.replaceAll('-', '')}`;
