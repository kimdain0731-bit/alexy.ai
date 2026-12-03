@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo.
echo  Alexy 과학 탐구실 서버를 켰어요.
echo  브라우저 주소: http://localhost:8000/
echo  이 검은 창을 닫으면 서버가 꺼져요.
echo.
start "" http://localhost:8000/
python -m http.server 8000
