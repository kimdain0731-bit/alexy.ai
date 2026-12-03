@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo.
echo  data\quiz.csv 의 문제를 홈페이지에 반영하는 중...
powershell -NoProfile -Command "$t = [IO.File]::ReadAllText((Join-Path (Get-Location) 'data\quiz.csv'), [Text.Encoding]::UTF8); $js = '/* AUTO-GENERATED from data/quiz.csv - do not edit. Edit the CSV and run the bat file. */' + [Environment]::NewLine + 'window.QUIZ_CSV = ' + (ConvertTo-Json $t) + ';'; [IO.File]::WriteAllText((Join-Path (Get-Location) 'data\quiz.js'), $js, (New-Object System.Text.UTF8Encoding $false))"
if errorlevel 1 (
  echo  [실패] 반영하지 못했어요. data\quiz.csv 파일이 있는지 확인해 주세요.
) else (
  echo  [완료] 이제 index.html 을 더블클릭해도 새 문제가 나와요.
)
echo.
pause
