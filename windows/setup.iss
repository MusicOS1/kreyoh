[Setup]
AppId={{E9D15621-4919-46D1-81EE-C43CFF15CD03}
AppName=FACKTS Music
AppVersion=0.1.0
AppPublisher=FACKTS Africa
AppPublisherURL=https://music.facktsafrica.co.ke/
DefaultDirName={localappdata}\Programs\FACKTS Music
DefaultGroupName=FACKTS Music
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir=dist
OutputBaseFilename=FACKTS-Music-Windows-Setup
SetupIconFile=app.ico
UninstallDisplayIcon={app}\FacktsMusic.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes

[Tasks]
Name: desktopicon; Description: "Create a desktop shortcut"; GroupDescription: "Additional shortcuts:"; Flags: checkedonce

[Files]
Source: "bin\Release\net48\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\FACKTS Music"; Filename: "{app}\FacktsMusic.exe"
Name: "{autodesktop}\FACKTS Music"; Filename: "{app}\FacktsMusic.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\FacktsMusic.exe"; Description: "Launch FACKTS Music"; Flags: nowait postinstall skipifsilent
