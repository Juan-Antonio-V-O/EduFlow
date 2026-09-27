Relaciones: [[@FT2_Angel]], [[@UXUI_Belen]], [[@FT1_Carmen]], [[@BK1_Miguel]]
, [[@BK2_Antonio]].

---

Esta guía es únicamente para la **primera vez**. Sigan los pasos en orden.

## PASO 1: Descargar e instalar las herramientas

Necesitan instalar dos programas en su computadora:

1. **Git para Windows:**
    
    - Entren a [git-scm.com/download/win](https://git-scm.com/download/win?utm_source=gemini) y descarguen el instalador de 64 bits.
        
    - Ejecuten el archivo descargado. En todas las pantallas de configuración presionen **"Next" / "Siguiente"** dejando todo por defecto (no cambien ninguna casilla) hasta completar la instalación.
        
2. **Visual Studio Code (si no lo tienen):**
    
    - Entren a [code.visualstudio.com](https://code.visualstudio.com/?utm_source=gemini) y descárguenlo.
        

> 💡 **Muy Importante:** Si tenían Visual Studio Code abierto mientras instalaban Git, **ciérrenlo por completo y vuelvan a abrirlo** para que reconozca a Git.

## PASO 2: Configuración única de saltos de línea (Súper Importante)

Como ustedes usan Windows y Juan usa Linux Fedora, hay que configurar Git una sola vez para que no dañe los archivos al editarlos:

1. Abran **Visual Studio Code**.
    
2. Abran la terminal presionando la tecla **`Ctrl + Ñ`** (o en el menú superior: _Terminal ➔ New Terminal_).
    
3. Copien y peguen el siguiente comando, luego presionen **Enter**:
    
    PowerShell
    
    ```
    git config --global core.autocrlf true
    ```
    

## PASO 3: Clonar (descargar) el repositorio por primera vez

1. En la misma terminal de VS Code, naveguen a la carpeta de su computadora donde guardan sus tareas o proyectos. Por ejemplo, si quieren guardarlo en _Documentos_, escriban:
    
    PowerShell
    
    ```
    cd ~/Documents
    ```
    
2. Ejecuten el comando para clonar el repositorio:
    
    Bash
    
    ```
    git clone https://github.com/Juan-Antonio-V-O/EduFlow.git
    ```
    
3. Verán que se descarga una carpeta llamada `EduFlow`.
    

## PASO 4: Abrir el proyecto en VS Code

1. En el menú superior de VS Code, vayan a **File ➔ Open Folder** (o _Archivo ➔ Abrir carpeta_).
    
2. Busquen y seleccionen la carpeta **`EduFlow`** que se acaba de descargar.
    
3. Si les sale una ventana preguntando _"Do you trust the authors of the files in this folder?"_, hagan clic en **"Yes, I trust the authors"**.
    

## PASO 5: Autenticación con GitHub (Inicio de Sesión)

La primera vez que intenten interactuar con el repositorio desde VS Code:

1. Abran la terminal (`Ctrl + Ñ`) dentro de la carpeta del proyecto y prueben ejecutar:
    
    Bash
    
    ```
    git fetch
    ```
    
2. Les aparecerá una ventana emergente de Windows (_Git Credential Manager_).
    
3. Seleccionen la opción **"Sign in with your browser"** (Iniciar sesión con el navegador).
    
4. Se abrirá su navegador, autoricen el acceso a su cuenta de GitHub y listo. Windows guardará sus credenciales para siempre.