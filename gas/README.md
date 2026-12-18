# 예약 백엔드 (Google Apps Script)

구글 시트에 연결된 Apps Script 웹앱입니다. 코드는 `src/main.ts`(TypeScript)에서 고치고,
`npm run gas:push`로 Google에 올립니다. 예약 데이터 형식과 검증 규칙은 `../shared/booking.ts`를 홈페이지와 함께 씁니다.

## 처음 연결하기 (한 번만)

1. **Apps Script API 켜기**: https://script.google.com/home/usersettings 에서 "Google Apps Script API"를 사용으로.
2. **스크립트 ID 확인**: 예약용 구글 시트 → 확장 프로그램 → Apps Script → 왼쪽 ⚙️ 프로젝트 설정 → "스크립트 ID" 복사.
3. **`gas/.clasp.json`**의 `PASTE_SCRIPT_ID_HERE`를 그 ID로 바꾸기 (공개돼도 되는 값).
4. **로그인**: 저장소 폴더에서 `npm run gas:login` → 브라우저에서 예약 시트를 가진 구글 계정으로 허용.
   (토큰은 `~/.clasprc.json`에 저장됨. 저장소에 넣지 말 것)
5. **올리기**: `npm run gas:push` (타입 검사 → 번들 → 업로드)
6. **초기 설정**: Apps Script 편집기 새로고침 → 함수 목록에서 `setup` 선택 → 실행 → 권한 허용.
   `예약`·`휴무` 탭과 머리글, 상태 드롭다운, 매일 오래된 예약을 지우는 트리거가 만들어집니다.
7. **웹 앱 배포**: 편집기 오른쪽 위 배포 → 새 배포 → 유형 "웹 앱"
   - 다음 사용자 인증 정보로 실행: **나**
   - 액세스 권한이 있는 사용자: **모든 사용자**
   - 배포 후 나오는 웹 앱 URL(`https://script.google.com/macros/s/…/exec`) 복사
8. URL을 `src/data/booking-config.ts`의 `BOOKING_API_URL`에 넣고 사이트를 배포하면 예약 폼이 열립니다.

> clasp 없이 하려면: `npm run gas:build` 후 `gas/dist/Code.js` 내용을 편집기의 `Code.gs`에 붙여넣고,
> 편집기 설정에서 "appsscript.json 표시"를 켠 뒤 `gas/appsscript.json` 내용을 붙여넣으면 됩니다.

## 코드를 고친 뒤

`npm run gas:push`만 하면 편집기의 코드는 바뀌지만, **웹 앱은 배포된 버전으로 계속 돕니다.**
같은 URL로 새 버전을 내려면:

```bash
npx clasp -P gas redeploy AKfycbyJK4eLRUh1ttnvDRy30oYbHU1uN80DX8tp8VPVcqqiOz-m8XALXcOulk_i4vXdEIU -d "설명"
```

(또는 편집기에서 배포 → 배포 관리 → 연필 → 버전 "새 버전" → 배포)

## 운영

- **예약 확인**: `예약` 탭. 확정하면 `상태`를 요청 → 확정/완료/취소로 바꾸기.
- **쉬는 날 막기**: `휴무` 탭 A열에 날짜(2026-12-25)를 적으면 홈페이지 달력에서 바로 빠집니다.
- **알림 받을 메일 바꾸기**: 프로젝트 설정 → 스크립트 속성에 `NOTIFY_EMAIL` 추가 (없으면 시트 주인 메일로 발송).
- **보유기간**: 접수 후 365일 지난 예약은 매일 새벽 4시에 자동 삭제 (개인정보처리방침과 맞춰야 함).
