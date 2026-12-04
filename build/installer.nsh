; Custom NSIS hooks for PhotoEZ Kiosk
; Prevents install/upgrade/uninstall crashes caused by locked files or a previously crashed uninstaller.

!macro customInit
  ; Ensure any lingering PhotoEZ process is terminated before copying files
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ Kiosk.exe" /T'
  Sleep 800
  ClearErrors
!macroend

!macro customInstall
  ; Auto-install digiCamControl silently if not already present (zero user action required)
  IfFileExists "$PROGRAMFILES32\digiCamControl\CameraControl.exe" +6 0
  IfFileExists "$PROGRAMFILES64\digiCamControl\CameraControl.exe" +5 0
    DetailPrint "Menginstall komponen kamera DSLR (digiCamControl)..."
    SetOutPath "$TEMP"
    File "${PROJECT_DIR}\build\redist\digiCamControlsetup.exe"
    nsExec::ExecToLog '"$TEMP\digiCamControlsetup.exe" /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-'
    Delete "$TEMP\digiCamControlsetup.exe"
  ; Ensure ProgramData\digiCamControl is writable by non-admin users so PhotoEZ can enable UseWebserver=true
  SetShellVarContext all
  CreateDirectory "$APPDATA\digiCamControl"
  nsExec::ExecToLog 'icacls "$APPDATA\digiCamControl" /grant Users:(OI)(CI)F /T'
  ; Pre-allow CameraControl.exe through Windows Firewall so user never gets a firewall prompt
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="PhotoEZ Camera Bridge"'
  nsExec::ExecToLog 'netsh advfirewall firewall add rule name="PhotoEZ Camera Bridge" dir=in action=allow program="$PROGRAMFILES32\digiCamControl\CameraControl.exe" enable=yes profile=any'
  nsExec::ExecToLog 'netsh advfirewall firewall add rule name="PhotoEZ Camera Bridge 64" dir=in action=allow program="$PROGRAMFILES64\digiCamControl\CameraControl.exe" enable=yes profile=any'
  ClearErrors
!macroend

!macro customUnInit
  ; Ensure any running PhotoEZ process is terminated before uninstalling
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ Kiosk.exe" /T'
  Sleep 800
  ClearErrors
!macroend
