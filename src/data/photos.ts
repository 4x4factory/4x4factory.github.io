// src/assets/photos/ 폴더의 사진을 자동으로 읽습니다. 사진을 넣고 빼는 것만으로 갤러리가 바뀝니다.
// 파일 이름 순서대로 보여 주고, 이름에서 설명 글을 만듭니다.
//   예: 01-jl-리프트업.jpg → "jl 리프트업"

import type { ImageMetadata } from 'astro';

export interface Photo {
  readonly image: ImageMetadata;
  /** 화면 낭독기·검색용 설명 (파일 이름에서 만듦) */
  readonly alt: string;
  readonly file: string;
}

type Modules = Record<string, { default: ImageMetadata }>;

// HEIC 등 다른 형식은 빌드에서 처리하지 못하므로 제외 (README 참고)
const workModules: Modules = import.meta.glob('../assets/photos/work/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true,
});
const shopModules: Modules = import.meta.glob('../assets/photos/shop/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true,
});

/** 파일 이름 → 설명 글: 확장자와 앞 번호를 떼고, - _ 를 띄어쓰기로 */
export function captionFromFile(file: string): string {
  return file
    .replace(/\.[^.]+$/, '')
    .replace(/^\d+[\s._-]*/, '')
    .replace(/[-_]+/g, ' ')
    .trim();
}

function toPhotos(modules: Modules, fallbackAlt: string): Photo[] {
  return Object.entries(modules)
    .map(([path, mod]) => {
      const file = path.split('/').pop() ?? path;
      const caption = captionFromFile(file);
      return { image: mod.default, alt: caption || fallbackAlt, file };
    })
    .sort((a, b) => a.file.localeCompare(b.file, 'ko', { numeric: true }));
}

/** 작업 사례 (갤러리) */
export const workPhotos: readonly Photo[] = toPhotos(workModules, '작업 사례 사진');

/** 매장 외관·내부 */
export const shopPhotos: readonly Photo[] = toPhotos(shopModules, '매장 사진');
