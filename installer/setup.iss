; The Windows installer of Nex, for NSH Setup (https://github.com/huacnlee/nsh-setup). build.ps1 compiles it:
;     installer/build.ps1 -Folder <the unpacked app> -Version <version> -Output <setup.exe>
;     -Architecture arm64 makes the one for Windows on ARM.
;
; It is the script that `nsh package --target windows` writes, with the look of Nex (theme.json, icon.png).
#ifndef Folder
  #error Name the unpacked app with /DFolder=
#endif

[Setup]
AppId=com.huacnlee.nex
AppName=Nex
AppVersion={#Version}
AppVerName=Nex {#Version}
AppPublisher=Jason Lee
AppPublisherURL=https://github.com/huacnlee/nex
AppSupportURL=https://github.com/huacnlee/nex/issues
VersionInfoVersion={#FileVersion}
DefaultDirName={autopf}\Nex
DefaultGroupName=Nex
DisableProgramGroupPage=yes
DisableDirPage=auto
PrivilegesRequired=lowest
; The app is for 64-bit Windows alone. Without this, Setup is a 32-bit program.
SetupArchitecture=x64
ArchitecturesAllowed={#Architecture}
ArchitecturesInstallIn64BitMode={#Architecture}
OutputBaseFilename=nex-setup
Compression=lzma2
SolidCompression=yes
#if Architecture == "arm64"
; Setup is a program for x64, which Windows runs on ARM since Windows 11.
MinVersion=10.0.22000
#else
MinVersion=10.0.17763
#endif
CloseApplications=force
ShowLanguageDialog=no
UsePreviousLanguage=no
UninstallDisplayIcon={app}\Nex.exe
UninstallDisplayName=Nex
SetupIconFile={#Folder}\nsh\icon.ico
WizardStyle=modern dynamic
WizardStyleFile=theme.json
WizardImageFile=icon.png
WizardSmallImageFile=icon-small.png
WizardImageFileDynamicDark=icon.png
WizardSmallImageFileDynamicDark=icon-small.png

#expr EmitLanguagesSection

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[InstallDelete]
; The files of the version before.
Type: filesandordirs; Name: "{app}\nsh"
Type: files; Name: "{app}\dxcompiler.dll"
Type: files; Name: "{app}\dxcompiler.LICENSE-LLVM.txt"
Type: files; Name: "{app}\dxcompiler.LICENSE-MIT.txt"
Type: files; Name: "{app}\dxcompiler.LICENSE-MS.txt"
Type: files; Name: "{app}\WebView2Loader.dll"
Type: files; Name: "{app}\WebView2Loader.LICENSE.txt"

[Dirs]
; The uninstaller leaves a directory that was there before, as after install.ps1, unless it is told to remove it.
Name: "{app}"; Flags: uninsalwaysuninstall

[Files]
Source: "{#Folder}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Nex"; Filename: "{app}\Nex.exe"; AppUserModelID: "com.huacnlee.nex"
Name: "{autodesktop}\Nex"; Filename: "{app}\Nex.exe"; AppUserModelID: "com.huacnlee.nex"; Tasks: desktopicon

[UninstallDelete]
; What an update of the app itself brought or left.
Type: filesandordirs; Name: "{app}\nsh"
Type: files; Name: "{app}\dxcompiler.dll"
Type: files; Name: "{app}\dxcompiler.LICENSE-LLVM.txt"
Type: files; Name: "{app}\dxcompiler.LICENSE-MIT.txt"
Type: files; Name: "{app}\dxcompiler.LICENSE-MS.txt"
Type: files; Name: "{app}\WebView2Loader.dll"
Type: files; Name: "{app}\WebView2Loader.LICENSE.txt"
Type: filesandordirs; Name: "{app}\.nsh-updater-*"

[Run]
Filename: "{app}\Nex.exe"; Description: "{cm:LaunchProgram,Nex}"; Flags: nowait postinstall skipifsilent

[CustomMessages]
SessionsRun=Terminal sessions of Nex are still running in the background.%n%nDo you want to end them and continue? What runs in them is lost.
SessionsStay=Nex still has terminal sessions in the background. End them, then run Setup again.
chinesesimplified.SessionsRun=Nex 的终端会话仍在后台运行。%n%n是否结束这些会话并继续？其中正在运行的程序会被终止。
chinesesimplified.SessionsStay=Nex 仍有终端会话在后台运行。请先结束它们，再重新运行安装程序。
chinesetraditional.SessionsRun=Nex 的終端工作階段仍在背景執行。%n%n是否結束這些工作階段並繼續？其中正在執行的程式會被終止。
chinesetraditional.SessionsStay=Nex 仍有終端工作階段在背景執行。請先結束它們，再重新執行安裝程式。

[Code]
function NshExpandEnvironmentStrings(Source: String; Target: String; Size: DWORD): DWORD;
  external 'ExpandEnvironmentStringsW@kernel32.dll stdcall';

function NshExpand(const Value: String): String;
var
  Buffer: String;
  Size: DWORD;
begin
  Result := Value;
  Size := NshExpandEnvironmentStrings(Value, #0, 0);
  if Size = 0 then
    Exit;
  SetLength(Buffer, Size);
  if NshExpandEnvironmentStrings(Value, Buffer, Size) > 0 then
    Result := Copy(Buffer, 1, Size - 1);
end;

procedure NshForgetPath(const App: String);
var
  Path, Kept, Folder: String;
  Start, Size: Integer;
begin
  if not RegQueryStringValue(HKEY_CURRENT_USER, 'Environment', 'Path', Path) then
    Exit;
  Kept := Path + ';';
  Start := 1;
  while Start <= Length(Kept) do
  begin
    Size := Pos(';', Copy(Kept, Start, Length(Kept)));
    Folder := RemoveQuotes(NshExpand(Copy(Kept, Start, Size - 1)));
    if (CompareText(Copy(AddBackslash(Folder), 1, Length(App)), App) = 0) and (Pos(';', Folder) = 0)
      and not DirExists(Folder) then
      Delete(Kept, Start, Size)
    else
      Start := Start + Size;
  end;
  Delete(Kept, Length(Kept), 1);
  if Kept <> Path then
    RegWriteExpandStringValue(HKEY_CURRENT_USER, 'Environment', 'Path', Kept);
end;

function NshProgram(Command: String): String;
var
  Quote: Integer;
begin
  StringChangeEx(Command, #9, ' ', True);
  Result := TrimLeft(Command);
  if Copy(Result, 1, 1) = '"' then
  begin
    Delete(Result, 1, 1);
    Quote := Pos('"', Result);
    if Quote > 0 then
      Result := Copy(Result, 1, Quote - 1);
  end
  else if Pos(' ', Result) > 0 then
    Result := Copy(Result, 1, Pos(' ', Result) - 1);
  StringChangeEx(Result, '/', '\', True);
  if CompareText(Copy(Result, 1, 8), '\\?\UNC\') = 0 then
    Result := '\' + Copy(Result, 8, Length(Result))
  else if Copy(Result, 1, 4) = '\\?\' then
    Delete(Result, 1, 4);
end;

function NshRmStart(var Session: DWORD; Flags: DWORD; Key: String): DWORD;
  external 'RmStartSession@rstrtmgr.dll stdcall';
function NshRmRegister(Session: DWORD; Files: UINT; var Names: String; Apps: UINT; App: DWORD; Services: UINT; Service: DWORD): DWORD;
  external 'RmRegisterResources@rstrtmgr.dll stdcall';
function NshRmShutdown(Session: DWORD; Flags: DWORD; Status: DWORD): DWORD;
  external 'RmShutdown@rstrtmgr.dll stdcall';
function NshRmEnd(Session: DWORD): DWORD;
  external 'RmEndSession@rstrtmgr.dll stdcall';

function NshClose(Exe: String): Boolean;
var
  Session: DWORD;
  Key: String;
begin
  Result := False;
  SetLength(Key, 33);
  if NshRmStart(Session, 0, Key) <> 0 then
    Exit;
  if NshRmRegister(Session, 1, Exe, 0, 0, 0, 0) = 0 then
    Result := NshRmShutdown(Session, 1, 0) = 0;
  NshRmEnd(Session);
end;

function NshRuns(const Exe: String): Boolean;
begin
  Result := FileExists(Exe);
  if Result then
  try
    TFileStream.Create(Exe, fmOpenReadWrite or fmShareDenyNone).Free;
    Result := False;
  except
  end;
end;

procedure NshUninstall;
var
  Command, Exe: String;
begin
  Exe := ExpandConstant('{app}') + '\Nex.exe';
  while not NshClose(Exe) and NshRuns(Exe) do
    if SuppressibleMsgBox(FmtMessage(SetupMessage(msgUninstallAppRunningError), ['Nex']), mbError, MB_OKCANCEL, IDCANCEL) <> IDOK then
      Abort;
  RegDeleteKeyIncludingSubkeys(HKEY_CURRENT_USER, 'Software\Classes\AppUserModelId\com.huacnlee.nex');
  RegDeleteKeyIncludingSubkeys(HKEY_CURRENT_USER, 'Software\Classes\CLSID\{A78E86A0-64F0-4545-87FE-941B010FA665}');
  if not RegQueryStringValue(HKEY_CURRENT_USER, 'Software\Microsoft\Windows\CurrentVersion\Run', 'com.huacnlee.nex', Command) then
    Exit;
  if (CompareText(NshProgram(Command), Exe) = 0)
    or (CompareText(NshProgram(NshExpand(Command)), Exe) = 0) then
    RegDeleteValue(HKEY_CURRENT_USER, 'Software\Microsoft\Windows\CurrentVersion\Run', 'com.huacnlee.nex');
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then
    NshUninstall
  else if CurUninstallStep = usPostUninstall then
    NshForgetPath(AddBackslash(ExpandConstant('{app}')));
end;

{ The sessions of Nex outlive its window, in nexd.exe. They end only when the user says so: a silent Setup stops. }
function EndSessions: Boolean;
var
  Server: String;
  Code, Count: Integer;
begin
  Server := ExpandConstant('{app}\nexd.exe');
  Result := not NshRuns(Server);
  if Result or (SuppressibleMsgBox(CustomMessage('SessionsRun'), mbConfirmation, MB_YESNO or MB_DEFBUTTON2, IDNO) <> IDYES) then
    Exit;
  Exec(Server, '--stop', '', SW_HIDE, ewWaitUntilTerminated, Code);
  for Count := 1 to 50 do begin
    Result := not NshRuns(Server);
    if Result then
      Exit;
    Sleep(100);
  end;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  if not EndSessions then
    Result := CustomMessage('SessionsStay');
end;

function InitializeUninstall: Boolean;
begin
  Result := EndSessions;
end;
