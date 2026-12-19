; ZoomZac installer (Inno Setup 6).
; Packs the launcher built by build.ps1 and the four game files from the repo
; root. Per-user by default, so there is no admin prompt; the player can pick
; any folder on the "Select Destination Location" page.

#ifndef MyAppVersion
  #define MyAppVersion "1.1.0"
#endif

[Setup]
AppId={{9F1D5B7E-6C2A-4E0B-9C3D-7A1F2B4C8D6E}
AppName=ZoomZac
AppVersion={#MyAppVersion}
AppVerName=ZoomZac {#MyAppVersion}
AppPublisher=ZoomZac
AppSupportURL=https://zoomzac.netlify.app/
DefaultDirName={autopf}\ZoomZac
DefaultGroupName=ZoomZac
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=dist
OutputBaseFilename=ZoomZac-Setup
SetupIconFile=..\favicon.ico
UninstallDisplayIcon={app}\ZoomZac.exe
UninstallDisplayName=ZoomZac
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "build\ZoomZac.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\index.html"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "..\styles.css"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "..\game.js"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "..\favicon.ico"; DestDir: "{app}\app"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\ZoomZac"; Filename: "{app}\ZoomZac.exe"; WorkingDir: "{app}"; IconFilename: "{app}\ZoomZac.exe"
Name: "{autodesktop}\ZoomZac"; Filename: "{app}\ZoomZac.exe"; WorkingDir: "{app}"; IconFilename: "{app}\ZoomZac.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\ZoomZac.exe"; Description: "{cm:LaunchProgram,ZoomZac}"; Flags: nowait postinstall skipifsilent
