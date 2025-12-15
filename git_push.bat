@echo off
cd /d "%~dp0"

echo Adding all changes...
git add .

echo Committing changes...
set /p msg="Enter commit message: "
git commit -m "%msg%"

echo Pulling latest changes from remote...
git pull origin main --rebase

echo Pushing to remote repository...
git push origin main

echo Done!
pause
