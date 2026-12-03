# Rescue Maze iPad Offline v3.2 — 격자 표시 안정화

- **수정:** 구버전 `index.html` + 신버전 `map.js` 같은 조합으로 불러오는 캐시 문제를 줄이기 위해 JavaScript를 `index.html` 안에 포함했습니다.
- **기본 격자:** 맵 편집 탭이 열리면 8×6(48칸)이 표시됩니다.
- **업데이트:** GitHub 저장소에서 기존 파일을 교체하고 Pages 배포 후 온라인 Safari에서 새로고침하세요. 기존 홈 화면 앱은 종료했다가 다시 실행합니다.
- **기존 데이터 보존:** 사이트 주소가 같으면 일반적으로 기존 IndexedDB는 보존됩니다. 앱/사이트 데이터 삭제는 저장한 경기 기록이 있는 경우 피하세요.
- **만약 여전히 빈 격자라면:** 지도 아래 상태 문구와 주소를 캡처해 보내주세요.
- **실기기 검증:** iPad Safari에서의 실제 확인은 아직 수행하지 못했습니다.

---

# Rescue Maze iPad Offline v3.1 — Primary / Secondary

**이 버전은 v3.0의 리그 분리 업데이트입니다.** 상단 리그 선택에서 Primary와 Secondary를 전환합니다. 각 리그는 지도·팀 목록·경기 기록·랭킹이 별도 저장됩니다.

## 리그별 점수

| 리그 | 피해자 유형 | Linear | Floating |
|---|---|---:|---:|
| Primary | Letter H/S/U | 10 | 30 |
| Primary | Color Red/Yellow/Green | 5 | 15 |
| Secondary | Letter Φ/Ψ/Ω | 5 | 15 |
| Secondary | Cognitive 2/1/0 | 10 | 30 |

- Primary 피해자 상태: H/Red=Harmed (키트 2개), S/Yellow=Stable (키트 1개), U/Green=Unharmed (키트 0개)
- Secondary 피해자 상태: Φ/2=Harmed, Ψ/1=Stable, Ω/0=Unharmed
- Secondary에는 기존 v3.0 `IndexedDB` 저장 키 `main`을 그대로 사용하여 기존 데이터 유지; Primary는 새 키 `main_primary` 사용
- JSON 백업 파일명에 리그명이 포함됩니다. **각 리그별로 별도 백업**해야 합니다. JSON 복원은 현재 선택한 리그의 데이터만 교체하므로 올바른 리그 선택 후 복원하세요.
- GitHub 업로드: ZIP 압축을 푼 `index.html`, `map.js`, `offline.js`, `sw.js`, `manifest.webmanifest`, PNG 2개를 기존 저장소 루트에 **덮어씌워 업로드**합니다. `README_IPAD.md`는 선택. 기존 GitHub Pages 주소는 그대로 사용합니다.
- **주의**: 전달된 2027 Primary PDF 본문에는 ‘인지 타깃’이라는 표기가 일부 남아 있지만, 색상 정의와 사용자 확인에 따라 이 앱에서는 Primary의 RED/YELLOW/GREEN을 Color Victim으로 구현했습니다. 최종 대회 공지/규정과 교차 확인이 필요합니다.

---

# Rescue Maze Referee — iPad 오프라인 v3.0 (v2.7 기반)

## 핵심

- 기존 v2.7 화면을 기반으로 Python / SQLite / 인터넷 요청을 제거했습니다.
- `offline.js`가 기존 Python 서버의 점수·랭킹 계산과 JSON API 동작을 브라우저에서 수행합니다.
- 모든 맵, 경기, 평가, 설정은 **이 기기의 IndexedDB**에 저장됩니다. 여러 기기 사이에 자동 동기화되지 않습니다.
- `sw.js` (Service Worker)가 화면·스크립트·아이콘을 오프라인 캐시합니다.
- v2.7의 JSON 내보내기(`/api/export`) 파일은 `설정 · 백업 → 백업으로 전체 복원`으로 가져올 수 있습니다.
- **SQLite 파일(`maze_scoring.sqlite3`)은 iPad에서 직접 가져올 수 없습니다.** v2.7 서버에서 먼저 JSON 백업을 내보내야 합니다.
- 비밀번호 로그인 없음: 아이패드 기기 잠금을 사용하세요.

## 1. 설치: HTTPS 정적 호스팅이 필요합니다

이 ZIP을 아이패드의 파일 앱에서 열기만 하면 PWA로 설치되지 않습니다. PWA는 첫 설치 시 HTTPS에서 Service Worker를 등록해야 합니다.

무료로 정적 페이지를 제공하는 GitHub Pages를 사용한다면:

1. GitHub에 저장소를 만듭니다. (GitHub Pages에서 접근할 수 있도록 일반적으로 public 저장소 사용)
2. **이 폴더의 다음 파일 6개**를 저장소 루트에 업로드합니다: `index.html`, `map.js`, `offline.js`, `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png` (총 7개).
3. 저장소 Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.
4. Pages 설정에 나오는 실제 HTTPS URL을 아이패드 Safari로 엽니다.
5. Safari 공유 버튼 → 홈 화면에 추가 → 웹앱으로 열기 → 추가.
6. **반드시 설치 직후 한 번 온라인 실행**하여 캐시가 완성된 상태를 확인합니다.
7. 아이패드를 비행기 모드로 하고 홈 화면 아이콘으로 앱을 다시 실행합니다.
8. 맵 1개 저장 → 채점 → 앱 완전 종료 후 재실행 → 자료 유지 확인 → JSON 백업까지 테스트합니다.

GitHub Pages는 앱의 **코드**가 공개될 수 있지만, 채점 데이터는 GitHub에 전송되지 않고 아이패드에 저장됩니다. 맵이나 기록이 담긴 JSON 파일은 GitHub 저장소에 업로드하지 마세요.

## 2. 노트북 테스트

해당 폴더에서 `python -m http.server 8000`을 실행하고 노트북에서 `http://localhost:8000` 접속하면 기능을 미리 확인할 수 있습니다. `localhost`는 Service Worker 등록을 지원하는 개발 예외입니다. 다만 실제 아이패드 설치는 HTTPS 공개 주소를 사용하세요.

## 3. 기존 v2.7 데이터를 옮기는 방법

1. 노트북의 v2.7 서버를 실행합니다.
2. `설정 · 백업 → 모든 데이터 JSON 백업` 버튼으로 JSON 다운로드.
3. JSON 파일을 아이패드 파일 앱에 복사(AirDrop 등).
4. iPad 오프라인 앱의 `설정 · 백업 → 백업 JSON 복원`으로 파일을 가져옵니다.
5. **복원은 아이패드의 기존 저장 기록을 전부 교체합니다.** 먼저 새 앱의 JSON 백업을 받아 두세요.

## 4. 현장 사용 주의

- 아이패드 단독 사용 권장. 네트워크, Railway, Python 설치 불필요(설치 이후).
- iPadOS/Safari의 저장소 정책에 따라 앱 데이터가 삭제될 수 있습니다. 경기 종료 때마다 JSON 백업 파일을 **파일 앱의 iCloud Drive 또는 외장 저장소**로 저장하세요. 인터넷이 없을 때 iCloud 동기화는 즉시 이루어지지 않을 수 있으므로 `나의 iPad`에 먼저 보관하는 편이 안전합니다.
- Safari의 `방문 기록 및 웹사이트 데이터 지우기`, 홈 화면 앱 삭제, 기기 공간 부족에 따른 정리는 기록 유실을 일으킬 수 있습니다.
- 자동 저장은 사용 중인 한 아이패드에 한정됩니다. iPad와 Windows 간 자동 동기화는 없습니다.
- iPad Safari 기종과 iPadOS 조합에 대한 실기기 테스트를 수행하지 않았습니다. 대회 전 반드시 실제 기기에서 비행기 모드 리허설하세요.
- 모든 4라운드가 완료된 팀에 대해 최저 **정규화 점수** 1개를 제외하며, 라운드 1위 1.000 정규화 방식은 기존 v2.7의 연산을 이식했습니다.

## 원본 v2.7 대비 변경점

- 제거: `server.py`, 서버 호스팅, SQLite 의존성.
- 추가: `offline.js` / Service Worker / 웹앱 매니페스트 / 터치 화면 개선.
- 유지: 맵 편집, 벽·피해자 마커, 자동 Linear/Floating 판정, 타일 방문 로그, 타일 맥락별 점수 버튼, LoP/취소, 라운드 정규화 순위, JSON 백업·복원, CSV 내보내기.


## v3.2: 리그 간 맵 복사

맵 편집기에서 상단 대상 리그(Primary/Secondary), Round, Field를 먼저 선택합니다. '복사할 원본 리그'에서 Primary 또는 Secondary를 선택하고 '복사할 저장된 맵'에서 원본을 고른 후 '선택한 저장 맵 복사' 버튼을 누릅니다. 복사 후 반드시 '맵 저장'을 눌러 확정하세요. 벽·타일·크기·타일 좌표와 피해자 부착 방향은 유지됩니다.

리그가 다른 경우 Letter H/S/U와 Φ/Ψ/Ω는 상태에 따라 상호 변환되며, Color Red/Yellow/Green과 Cognitive 2/1/0도 피해자 상태(Harmed/Stable/Unharmed)별로 대응하여 바뀝니다. **이 변환은 맵 편집을 위한 의미상 대응이며 실제 Cognitive 링의 색상 패턴을 복제하는 것은 아닙니다.** 리그별 점수는 해당 리그 규정에 따라 계산되고, 팀·채점 기록·순위는 복사되지 않습니다.

GitHub Pages에 압축 해제한 파일 8개를 올린 후, 온라인 상태에서 v3.2 화면을 확인하고 홈 화면 앱을 재시작해 오프라인 캐시가 갱신되었는지 확인하세요.
