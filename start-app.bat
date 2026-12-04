@echo off
cd /d "%~dp0"
echo Dang khoi dong VocabMaster...
start "" http://localhost:5173/
npm.cmd run dev
pause
