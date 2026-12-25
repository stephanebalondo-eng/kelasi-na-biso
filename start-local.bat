@echo off
setlocal
set "ROOT=%~dp0"
set "PHP=C:\xampp\php\php.exe"

if not exist "%PHP%" (
  echo PHP n'a pas ete trouve dans C:\xampp\php.
  echo Installez XAMPP ou modifiez le chemin PHP dans start-local.bat.
  pause
  exit /b 1
)

echo Kelasi Na Biso demarre en local avec SQLite.
echo Ouvrez http://127.0.0.1:8080 dans votre navigateur.
echo Gardez cette fenetre ouverte pendant l'utilisation.
echo Appuyez sur Ctrl+C pour arreter le serveur.
"%PHP%" -S 127.0.0.1:8080 -t "%ROOT%apps\web" "%ROOT%server\router.php"
endlocal
