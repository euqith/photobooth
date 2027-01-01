; Custom NSIS hooks for PhotoEZ Kiosk
; Prevents install/upgrade/uninstall crashes caused by locked files or a previously crashed uninstaller.

!macro customInit
  ; Ensure any lingering PhotoEZ or native camera bridge process is terminated before copying files
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ Kiosk.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "canon-wpd-bridge.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "CameraControl.exe" /T'
  Sleep 800
  ClearErrors
!macroend

!macro customInstall
  ; Native Canon WPD bridge (bin\canon-wpd-bridge.exe) is bundled directly inside PhotoEZ
  ; and uses built-in Windows WPD/PTP drivers — no third-party camera software installation required.
  ClearErrors
!macroend

!macro customUnInit
  ; Ensure any running PhotoEZ or native camera bridge process is terminated before uninstalling
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ Kiosk.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "canon-wpd-bridge.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "CameraControl.exe" /T'
  Sleep 800
  ClearErrors
!macroend
