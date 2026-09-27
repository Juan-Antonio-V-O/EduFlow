Relaciones: [[@BK2_Antonio]], [[@FT2_Angel]], [[@UXUI_Belen]], [[@FT1_Carmen]], [[@BK1_Miguel]]

---

Hola equipo 👋. Para trabajar en **Selenium (EduFlow)** sin borrarnos el trabajo entre nosotros ni tener problemas al descargar las notas y el código, sigan este flujo de trabajo en su terminal de **Visual Studio Code**.

### 🚨 REGLA DE ORO 🚨

> **1. Al empezar a trabajar:** Hacen un `PULL` para descargar lo nuevo. **2. Al terminar de trabajar:** Hacen un `PUSH` para subir sus avances.

## 🛠️ PASO 1: Abrir la terminal en la carpeta correcta

1. Abre **Visual Studio Code**.
    
2. Abre la terminal presionando la tecla **`Ctrl + Ñ`** (o en el menú superior: _Terminal ➔ New Terminal_).
    
3. **Punto crítico:** Asegúrate de estar parado dentro de la carpeta del proyecto.
    
    - Ejecuta este comando para probar:
        
        Bash
        
        ```
        git status
        ```
        
    - ❌ **Si sale un error en rojo que dice `fatal: not a git repository`:** Significa que estás parado en una carpeta de tu laptop fuera del proyecto. Ejecuta `cd EduFlow` (o el nombre de la carpeta que clonaste) para entrar a la carpeta correcta.
        
    - ✅ **Si sale texto con la palabra `branch main`:** ¡Estás en el lugar correcto!
        

## 📥 PASO 2: Antes de empezar a escribir (Descargar cambios de los demás)

Antes de mover cualquier línea de código o editar una nota en Obsidian, descarga lo que subieron tus compañeros a GitHub:

1. Escribe en la terminal:
    
    Bash
    
    ```
    git pull origin main --rebase
    ```
    
2. Presiona **Enter**.
    
3. _¿Qué hace esto?_ Descarga todo lo nuevo que subió el equipo y lo coloca en tu laptop sin desordenar tu carpeta.
    

## ✍️ PASO 3: Trabaja con normalidad

Crea tu código, edita las notas en Obsidian o diseña tus pantallas en VS Code.

## 📤 PASO 4: Guardar y subir tus avances a GitHub

Cuando termines una tarea o tu jornada de trabajo, sigue estos **3 comandos en orden**:

### 1️⃣ Preparar los archivos que modificaste

Bash

```
git add .
```

_(No olvides incluir el punto al final)._

### 2️⃣ Darle un nombre a tu avance (Commit)

Bash

```
git commit -m "feat: explicacion breve de lo que hiciste"
```

_Ejemplo:_ `git commit -m "feat: maquetado inicial del formulario login"`

### 3️⃣ Subir tus cambios a GitHub

Bash

```
git push origin main
```

¡Listo! Tus cambios ya están a salvo en el servidor y tus compañeros los podrán descargar.

## ⚠️ ¿Qué hacer si Git te muestra un mensaje de error o bloqueo?

Si al intentar hacer `git pull` la terminal te dice que **tienes cambios sin guardar (`working tree not clean`)**:

1. En lugar de asustarte, ejecuta primero los pasos de subida para guardar lo tuyo:
    
    Bash
    
    ```
    git add .
    git commit -m "feat: mis avances locales"
    ```
    
2. Y luego vuelve a descargar lo de GitHub:
    
    Bash
    
    ```
    git pull origin main --rebase
    ```
    
3. Finalmente sube todo:
    
    Bash
    
    ```
	git push origin main
    ```

