# 우리의 하루 — 부부 공용 캘린더 + 할 일 앱

React + Vite + Firebase Authentication + Cloud Firestore + PWA 기반입니다. Android와 iOS에서 브라우저로 이용하거나 홈 화면에 설치할 수 있습니다.

## 1. Firebase 준비 (필수)
1. https://console.firebase.google.com 에서 프로젝트 생성
2. **Authentication → Sign-in method → 이메일/비밀번호** 사용 설정
3. **Firestore Database** 생성 (가까운 리전 선택). 처음부터 테스트 모드로 장기간 운영하지 마세요.
4. **프로젝트 설정 → 내 앱 → 웹 앱 등록** 후 firebaseConfig의 값을 확인
5. 이 전달본에는 `.env`에 Firebase 웹 설정값이 이미 입력되어 있습니다. 값은 웹 앱 공개 구성 값이며 비밀 관리자 키가 아닙니다.
6. Firebase 콘솔 **Firestore Database → 규칙**에 `firestore.rules` 내용을 붙여넣고 **게시**. 보안 규칙을 게시하기 전에는 개인 정보를 등록하지 마세요.
7. Firebase Authentication → Settings → Authorized domains에 배포 도메인 추가

## 2. 실행
Node.js 20 이상 권장.
```bash
npm install
npm run dev
```
브라우저에 표시된 로컬 URL에서 동작을 확인하세요. 두 기기 동기화 테스트는 HTTPS로 배포한 뒤 진행하는 것이 편합니다.

## 3. 배포
```bash
npm run build
```
생성된 `dist/` 폴더를 Firebase Hosting, Netlify, Vercel 등 HTTPS 정적 호스팅에 배포합니다. Firebase Hosting 예시:
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
# public directory: dist / single-page app: Yes / overwrite index.html: No
npm run build
firebase deploy --only hosting
```

## 4. 부부 연결
1. 각자 **다른 이메일**로 회원가입
2. 한 명이 '새 공용 공간 만들기' 선택
3. 설정(톱니바퀴)에서 10자리 초대코드를 확인하고 상대에게 전달
4. 상대는 '초대코드로 참여' 선택
5. 두 기기에서 일정과 할 일이 실시간 반영됩니다.

## 5. 휴대폰 홈 화면에 설치
- **갤럭시 / Chrome:** HTTPS 앱 주소 열기 → 브라우저 메뉴 → '앱 설치' 또는 '홈 화면에 추가'
- **아이폰 / Safari:** HTTPS 앱 주소 열기 → 공유 → '홈 화면에 추가'
- **APK가 꼭 필요하다면:** Android Studio + Capacitor 등으로 별도 패키징할 수 있습니다. 이 저장소에는 빌드된 APK가 포함되지 않습니다. iOS에서는 APK를 설치할 수 없습니다.

## 6. 기능과 한계
- 일정 추가/수정/삭제, 월간 달력, 상세 메모, 작성자 표시
- 할 일 추가/수정/삭제, 체크박스, 완료 목록 기본 접힘, 완료자 표시
- 반복: 매일 / 매주 / 매월 (매월 31일 지정 시 해당 날짜가 없는 달은 표시하지 않음)
- 반복 할 일은 **오늘 날짜별로** 완료 여부가 저장됩니다. 반복하지 않는 할 일은 **시작 날짜에만** 표시됩니다. 할 일 화면은 오늘 기준이며 날짜별 과거 할 일 보기/미래 할 일 보기는 미구현입니다.
- 알림: 브라우저 알림 권한을 받은 상태에서 **앱이 열려 있고 활성화된 동안** 일정의 시작 시각에 알림 시도. 앱 종료 시 푸시, OS 차원의 예약 알림, 이메일 알림은 미구현입니다. 기기 절전/백그라운드 제한 시 알림이 누락될 수 있습니다.
- 오프라인 수정 충돌 해결, 초대코드 회전/취소, 계정 복구, 멤버 탈퇴/교체, 데이터 내보내기, 완전한 푸시 알림은 추가 개발 대상입니다.
- 본 앱은 개인용 MVP입니다. 실서비스 공개 전 보안 규칙 테스트, 접근성, 오류 처리 및 멀티디바이스 검증을 권장합니다.

## 주의
Firebase 프로젝트 설정 없이는 로그인/실시간 공유가 동작하지 않습니다. Firebase 설정 파일 `.env`는 Git에 올리지 않는 것을 권장합니다. `VITE_*` 구성은 클라이언트에서 공개되므로 서버 관리자 키를 넣지 마세요.
