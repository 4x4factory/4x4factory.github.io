/**
 * 검색 사이트 소유 확인 코드. 공개돼도 괜찮은 값입니다.
 * 각 사이트가 주는 <meta name="..." content="이 부분"> 의 content 값만 넣으세요.
 * 비어 있으면 태그를 넣지 않습니다.
 */
export const siteVerification = {
  /** 구글 서치콘솔 → URL 접두어 → HTML 태그 (google-site-verification) */
  google: 'aMTnmJsMCUd8aJSv7ANUyVJKQTAMekNilLZt3mRftcw',
  /** 네이버 서치어드바이저 → HTML 태그 (naver-site-verification) */
  naver: '9ec74f5a51aef12153c4e725e2ad94c30b3bb779',
} as const;
