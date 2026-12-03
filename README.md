# RPAVER

캐릭터와 아이템 사전, 히스토리, 게시판, 갤러리와 실시간 채팅을 제공하는 Next.js 웹 앱입니다.

## Firebase 및 이미지 생성 서버 설정

로컬 개발에서는 프로젝트 루트의 `.env.local`에, 배포 환경에서는 호스팅 서비스의 환경 변수에 값을 설정합니다.

| 용도 | 환경 변수 |
| --- | --- |
| Firebase 웹 앱 설정 | `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` |
| 채팅 Realtime Database | `NEXT_PUBLIC_FIREBASE_DATABASE_URL` |
| 서버 서비스 계정 | `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` |
| 이미지 생성 워커 URL | `TXT2IMG_WORKER_URL` (생략하면 기존 `https://rpavergen.loca.lt/txt2img` 사용) |

Firebase Admin은 서버 키를 지정하면 해당 서비스 계정으로 연결합니다. 관리형 Google Cloud 환경에서는 연결된 서비스 계정의 Application Default Credentials도 사용할 수 있습니다. 클라이언트와 서버의 프로젝트 및 버킷을 일치시키세요. 서비스 계정의 키에 들어간 줄바꿈은 실제 줄바꿈과 `\n`을 모두 지원합니다. 키를 교체할 때는 서버 환경 변수를 갱신하고 재배포한 뒤 인증이 동작하는지 확인하고 기존 키를 폐기합니다.

API는 Firebase ID 토큰을 `Authorization: Bearer <ID token>`으로 받습니다. 로그인한 사용자는 스톡 이미지를 캐릭터 앨범으로 복사하거나 캐릭터 앨범을 다운로드할 수 있고, `imgStock/`와 `charactersIMG/`의 공유 파일을 선택해 이동할 수 있습니다. 다른 경로로 이동하거나 폴더 전체를 옮기려면 Firestore의 `users/{uid}.admin`이 `true`여야 합니다. 배포된 Firestore 규칙에서 일반 사용자가 이 필드를 승격할 수 없도록 관리해야 합니다. 브라우저가 직접 수행하는 업로드와 삭제에는 배포된 Firebase Storage 규칙이 적용됩니다.

## 로컬 실행과 검증

| 명령 | 용도 |
| --- | --- |
| `npm ci` | 잠금 파일에 기록된 의존성 설치 |
| `npm run dev` | 개발 서버 실행 |
| `npm run lint` | 프로젝트 전체 ESLint 검사 |
| `npm test` | 프로덕션 빌드, API 인증 검사, 앨범 로딩 회귀 검사 실행 |
| `npm run build` 후 `npm start` | 프로덕션 서버를 로컬에서 실행 |

개발 서버는 기본적으로 [localhost:3000](http://localhost:3000)에서 열립니다. 인증 회귀 검사는 로컬 서버에 로그인 토큰 없이 요청을 보내 5개 API 모두 401을 반환하는지 확인합니다.
