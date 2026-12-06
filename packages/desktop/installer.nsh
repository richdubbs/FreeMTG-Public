; Fast running-app check for NSIS updates: replaces electron-builder's default PowerShell Get-CimInstance checks
; (which cold-start PowerShell several times across the installer and old uninstaller) with the bundled nsProcess plugin.
!macro customCheckAppRunning
  ${nsProcess::FindProcess} "${APP_EXECUTABLE_FILENAME}" $R0
  ${if} $R0 == 0
    ${if} ${isUpdated}
      ; Give the old copy a moment to exit on its own before closing it.
      StrCpy $R1 0
      wait_updated_exit:
        Sleep 200
        ${nsProcess::FindProcess} "${APP_EXECUTABLE_FILENAME}" $R0
        ${if} $R0 != 0
          Goto app_not_running
        ${endIf}
        IntOp $R1 $R1 + 1
        ${if} $R1 < 10
          Goto wait_updated_exit
        ${endIf}
      Goto do_close_app
    ${endIf}
    MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "$(appRunning)" /SD IDOK IDOK do_close_app
    ${nsProcess::Unload}
    Quit

    do_close_app:
    DetailPrint "$(appClosing)"
    ${nsProcess::CloseProcess} "${APP_EXECUTABLE_FILENAME}" $R0
    Sleep 300
    ${nsProcess::FindProcess} "${APP_EXECUTABLE_FILENAME}" $R0
    ${if} $R0 == 0
      Sleep 700
      ${nsProcess::KillProcess} "${APP_EXECUTABLE_FILENAME}" $R0
      Sleep 300
    ${endIf}
  ${endIf}
  app_not_running:
  ${nsProcess::Unload}
!macroend

; Online play: hosting opens a UDP port on every interface, which makes Windows ask for network access. The installer allows the app itself
; (inbound, every network type), so Windows has no reason to ask, after an update either. Replaced on every install; removed on a real uninstall.
!macro customInstall
  nsExec::Exec 'netsh advfirewall firewall delete rule name="FreeMTG online play"'
  Pop $0
  nsExec::Exec 'netsh advfirewall firewall add rule name="FreeMTG online play" dir=in action=allow program="$INSTDIR\${APP_EXECUTABLE_FILENAME}" enable=yes profile=any'
  Pop $0
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
    nsExec::Exec 'netsh advfirewall firewall delete rule name="FreeMTG online play"'
    Pop $0
  ${endIf}
!macroend
