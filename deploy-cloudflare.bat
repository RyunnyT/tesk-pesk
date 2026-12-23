@echo off
chcp 65001 > nul
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ============================================
echo   TESK ^& PESK  Cloudflare Pages 배포
echo ============================================
echo.

set DEPLOY_DIR=%TEMP%\tesk-cf-%RANDOM%
mkdir "%DEPLOY_DIR%"

echo [1/6] 웹 HTML 복사 (위젯 index.html 과 밑줄로 시작하는 확인용 파일 제외)...
for %%F in ("%~dp0*.html") do (
    set "FN=%%~nxF"
    rem 밑줄로 시작하는 파일(_local.html, _rating_lab.html 등)은 개발 확인용이라 배포하지 않는다
    if /I not "!FN!"=="index.html" if not "!FN:~0,1!"=="_" copy "%%F" "%DEPLOY_DIR%\" >nul
)

echo [2/6] 공통 모듈(shared/) 복사...
if exist "%~dp0shared" (
    mkdir "%DEPLOY_DIR%\shared"
    copy "%~dp0shared\*.js" "%DEPLOY_DIR%\shared\" >nul
    if exist "%~dp0shared\*.css" copy "%~dp0shared\*.css" "%DEPLOY_DIR%\shared\" >nul
    rem 기본 지문 은행(literacy-bank.json) 같은 자료 파일
    if exist "%~dp0shared\*.json" copy "%~dp0shared\*.json" "%DEPLOY_DIR%\shared\" >nul
)

echo [3/6] PWA 자산(매니페스트/서비스워커/아이콘) + 아바타 스프라이트 복사...
for %%A in (pesk-manifest.json pesk-service-worker.js pesk-icon-192.png pesk-icon-512.png pesk-icon.svg avatar-sprites.js avatar-extras.js avatar-female.js pet-sprites.js boss-sprites.js quiz-bank.js math-types.js quiz-rating.js rpg-monsters.js) do (
    if exist "%~dp0%%A" copy "%~dp0%%A" "%DEPLOY_DIR%\" >nul
)
rem 마이룸 캐릭터 PixelLab 그림 (shared/pesk-av-pixel.js)
if exist "%~dp0av-pixel" xcopy /e /i /q /y "%~dp0av-pixel" "%DEPLOY_DIR%\av-pixel" >nul

echo [4/6] 라우팅 설정(_redirects) 복사 + 루트(/) = landing 설정...
if exist "%~dp0_redirects" copy "%~dp0_redirects" "%DEPLOY_DIR%\" >nul
REM 루트(/)에서 학생/교사 진입점인 landing 이 뜨도록 index.html 로 복사.
REM (위젯 전용 index.html 은 위 [1/6]에서 이미 제외했습니다.)
if exist "%DEPLOY_DIR%\landing.html" copy "%DEPLOY_DIR%\landing.html" "%DEPLOY_DIR%\index.html" >nul

echo [4.5/6] 아르카 연대기(베타 체험판) 파일 하나로 묶어 복사...
REM arca\dist 는 git 에 없으므로 배포할 때마다 새로 만든다(python 이 있어야 함).
REM 학생 앱의 「🧪 아르카(베타)」 메뉴가 arca.html 을 연다. 선생님 대시보드의 「학습 기록 모아 보기」는 arca-teacher.html.
if exist "%~dp0arca\tools\build_single.py" (
    python "%~dp0arca\tools\build_single.py" >nul 2>nul
    if errorlevel 1 py "%~dp0arca\tools\build_single.py" >nul 2>nul
)
if exist "%~dp0arca\dist\arca-chronicles.html" (
    copy "%~dp0arca\dist\arca-chronicles.html" "%DEPLOY_DIR%\arca.html" >nul
    copy "%~dp0arca\dist\teacher.html" "%DEPLOY_DIR%\arca-teacher.html" >nul
) else (
    echo   [알림] 아르카 파일을 만들지 못했어요. python 을 설치하거나 arca\tools\build_single.py 를 먼저 실행하세요. 나머지는 그대로 배포합니다.
)
echo [4.6/6] 내가 용사일까?(베타 체험판, 5~6학년판) 파일 하나로 묶어 복사...
REM 게임 폴더는 이 저장소 옆의 hero-hunt 폴더(따로 된 git, 브랜치 hero-hunt-u76nyg). 배포할 때마다 새로 묶는다.
REM 본판(hero-game)이 아니라 5~6학년판을 바로 묶으므로 build_single.py 이름 바꾸기는 필요 없다.
REM 학생 앱의 「🗡️ 용사(베타)」 메뉴가 hero.html 을 연다. 학습 기록 모아 보기는 hero-teacher.html.
set "HERO_DIR=%~dp0..\hero-hunt"
if exist "%HERO_DIR%\tools\build_single.py" (
    python "%HERO_DIR%\tools\build_single.py" >nul 2>nul
    if errorlevel 1 py "%HERO_DIR%\tools\build_single.py" >nul 2>nul
)
if exist "%HERO_DIR%\dist\hero-game.html" (
    copy "%HERO_DIR%\dist\hero-game.html" "%DEPLOY_DIR%\hero.html" >nul
    copy "%HERO_DIR%\dist\teacher.html" "%DEPLOY_DIR%\hero-teacher.html" >nul
    REM 마이룸 「⚔️ 용사 장비」 그림(용사 전용 장비 아이콘·가구·유니크 무기)
    xcopy /e /i /q /y "%HERO_DIR%\assets\hd\icons" "%DEPLOY_DIR%\hero-gear\icons" >nul
    xcopy /e /i /q /y "%HERO_DIR%\assets\hd\props" "%DEPLOY_DIR%\hero-gear\props" >nul
    if not exist "%DEPLOY_DIR%\hero-gear\misc" mkdir "%DEPLOY_DIR%\hero-gear\misc"
    copy "%HERO_DIR%\assets\hd\misc\w-*.png" "%DEPLOY_DIR%\hero-gear\misc\" >nul
) else (
    echo   [알림] 내가 용사일까? 파일을 찾지 못했어요. hero-hunt 폴더가 tesk 폴더 옆에 있는지 확인하세요. 나머지는 그대로 배포합니다.
)
echo [5/6] 배포 대상:
dir /b "%DEPLOY_DIR%"
echo.

where npx >nul 2>nul
if errorlevel 1 (
    echo Node.js/npx 가 없습니다. https://nodejs.org 에서 설치해주세요.
    rmdir /s /q "%DEPLOY_DIR%"
    pause
    exit /b 1
)

echo [6/6] Cloudflare Pages 배포 중...
cd /d "%DEPLOY_DIR%"
call npx wrangler pages deploy . --project-name=tesk-pesk --branch=main --commit-dirty=true

cd /d "%~dp0"
rmdir /s /q "%DEPLOY_DIR%"

echo.
echo ============================================
echo   배포 완료. 위 URL 확인:
echo     /          - 학생/교사 로그인(landing)
echo     /teacher   - 교사 대시보드
echo     /master    - 마스터 관리자
echo     /arca      - 아르카 연대기 체험판(베타)
echo     /hero      - 내가 용사일까? 체험판(베타, 5~6학년판)
echo ============================================
pause
