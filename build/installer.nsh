; Custom NSIS hooks for PhotoEZ Kiosk
; Prevents install/upgrade/uninstall crashes caused by locked files or a previously crashed uninstaller.

!macro customInit
  ; Ensure any lingering PhotoEZ process is terminated before copying files
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ Kiosk.exe" /T'
  Sleep 800
  ClearErrors
!macroend

!macro customUnInit
  ; Ensure any running PhotoEZ process is terminated before uninstalling
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ Kiosk.exe" /T'
  Sleep 800
  ClearErrors
!macroend
