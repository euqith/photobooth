; Custom NSIS hooks for PhotoEZ Kiosk
; Prevents install/upgrade/uninstall crashes caused by locked files or a previously crashed uninstaller.

!macro customInit
  ; Ensure any lingering PhotoEZ or digiCamControl process is terminated before copying files
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ Kiosk.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "CameraControl.exe" /T'
  Sleep 800
  ClearErrors
!macroend

!macro customInstall
  ; Auto-install digiCamControl 2.1.7.0 silently using WiX Burn flags (/install /quiet /norestart)
  IfFileExists "$PROGRAMFILES32\digiCamControl\CameraControl.exe" dcc_done 0
  IfFileExists "$PROGRAMFILES64\digiCamControl\CameraControl.exe" dcc_done 0
    DetailPrint "Menginstall komponen kamera DSLR (digiCamControl 2.1.7)..."
    SetOutPath "$TEMP"
    File "${PROJECT_DIR}\build\redist\digiCamControlsetup_2.1.7.0.exe"
    nsExec::ExecToLog '"$TEMP\digiCamControlsetup_2.1.7.0.exe" /install /quiet /norestart'
    ; Fallback silent repair if a prior broken registration prevented fresh /install
    IfFileExists "$PROGRAMFILES32\digiCamControl\CameraControl.exe" dcc_cleanup 0
    IfFileExists "$PROGRAMFILES64\digiCamControl\CameraControl.exe" dcc_cleanup 0
      nsExec::ExecToLog '"$TEMP\digiCamControlsetup_2.1.7.0.exe" /repair /quiet /norestart'
    dcc_cleanup:
    Delete "$TEMP\digiCamControlsetup_2.1.7.0.exe"
  dcc_done:
  ; Ensure ProgramData\digiCamControl is writable by non-admin users so PhotoEZ can enable UseWebserver=true
  SetShellVarContext all
  CreateDirectory "$APPDATA\digiCamControl"
  nsExec::ExecToLog 'icacls "$APPDATA\digiCamControl" /grant Users:(OI)(CI)F /T'
  ; Pre-allow CameraControl.exe through Windows Firewall so user never gets a firewall prompt
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="PhotoEZ Camera Bridge"'
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="PhotoEZ Camera Bridge 64"'
  nsExec::ExecToLog 'netsh advfirewall firewall add rule name="PhotoEZ Camera Bridge" dir=in action=allow program="$PROGRAMFILES32\digiCamControl\CameraControl.exe" enable=yes profile=any'
  nsExec::ExecToLog 'netsh advfirewall firewall add rule name="PhotoEZ Camera Bridge 64" dir=in action=allow program="$PROGRAMFILES64\digiCamControl\CameraControl.exe" enable=yes profile=any'
  ClearErrors
!macroend

!macro customUnInit
  ; Ensure any running PhotoEZ or digiCamControl process is terminated before uninstalling
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "PhotoEZ Kiosk.exe" /T'
  nsExec::ExecToLog 'taskkill /F /IM "CameraControl.exe" /T'
  Sleep 800
  ClearErrors
!macroend
