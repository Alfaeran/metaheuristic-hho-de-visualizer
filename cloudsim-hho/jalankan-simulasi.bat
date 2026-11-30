@echo off
rem Jalankan simulasi CloudSim lalu buka grafiknya di browser.
rem Pakai: jalankan-simulasi.bat [run] [iterasi] [task dipisah koma]
rem Contoh cepat: jalankan-simulasi.bat 3 200 "100,200"
setlocal
cd /d "%~dp0"

set "MVN="
where mvn >nul 2>nul && set "MVN=mvn"
if not defined MVN if defined MAVEN_HOME if exist "%MAVEN_HOME%\bin\mvn.cmd" set "MVN=%MAVEN_HOME%\bin\mvn.cmd"
if not defined MVN if exist "D:\Backup DOwnload 2\Apache Maven\apache-maven-3.9.16\bin\mvn.cmd" set "MVN=D:\Backup DOwnload 2\Apache Maven\apache-maven-3.9.16\bin\mvn.cmd"
if not defined MVN (
  echo Maven tidak ditemukan. Pasang Maven atau atur MAVEN_HOME, lalu ulangi.
  pause
  exit /b 1
)

set "RUN=%~1"
set "ITER=%~2"
set "TASK=%~3"
if not defined RUN set "RUN=10"
if not defined ITER set "ITER=500"
if not defined TASK set "TASK=100,200,500,1000"

echo Mengompilasi program...
rem Coba tanpa internet dulu, unduh pustaka hanya bila belum ada.
call "%MVN%" -o -q compile >nul 2>nul || call "%MVN%" -q compile
if errorlevel 1 (
  echo Kompilasi gagal.
  pause
  exit /b 1
)
call "%MVN%" -o -q exec:java "-Dexec.mainClass=id.kelompok2.hho.experiment.GrafikSimulasi" "-Dexec.args=%RUN% %ITER% %TASK%"
if errorlevel 1 echo Simulasi gagal dijalankan.
pause
