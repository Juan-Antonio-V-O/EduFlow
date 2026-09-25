Relaciones: [[Algoritmo General (Selerium)]], [[Wireframes_y_Flujos]].

---
ALGORITMO Sistema_Selenium_Provisional_EduFlow

	// ----------------------------------------------------
	// 1. INICIO DE SESIÓN Y VALIDACIÓN DE ROL
	// ----------------------------------------------------
	INICIO

    Escribir "Ingrese correo y contraseña"
    Leer correo, password

    usuario = ValidarCredenciales(correo, password)

    SI usuario == NULL ENTONCES
        MostrarMensaje("Error: Credenciales no válidas")
        DETENER
    SINO
        token = GenerarTokenSesion(usuario.id, usuario.rol)
        MostrarMensaje("Bienvenido " + usuario.nombre)
    FIN SI

    // ----------------------------------------------------
    // 2. ENRUTAMIENTO DE VISTA SEGÚN EL ROL
    // ----------------------------------------------------
    SEGUN usuario.rol HACER

        // ------------------------------------------------
        // ROL: ALUMNO
        // ------------------------------------------------
        CASO "Alumno":
            CargarVista("Dashboard_Alumno")
            
            // Datos del Inicio
            tareas_pendientes = ObtenerTareasPendientes(usuario.id)
            eventos_calendario = ObtenerCalendarioEntregas(usuario.id)
            
            MostrarPantalla(tareas_pendientes, eventos_calendario)

            SI OpcionSeleccionada == "SubirTarea" ENTONCES
                archivo = SeleccionarArchivo()
                SI ValidarFormato(archivo, [".pdf", ".zip"]) ENTONCES
                    RegistrarEntrega(usuario.id, archivo)
                    MostrarMensaje("Entrega subida con éxito")
                SINO
                    MostrarMensaje("Error: Solo se permiten archivos PDF o ZIP")
                FIN SI
            FIN SI

        // ------------------------------------------------
        // ROL: PROFESOR
        // ------------------------------------------------
        CASO "Profesor":
            CargarVista("Dashboard_Profesor")

            // Datos del Inicio
            horario_hoy = ObtenerHorarioClases(usuario.id, FechaActual())
            entregas_por_calificar = ObtenerEntregasPendientes(usuario.id)

            MostrarPantalla(horario_hoy, entregas_por_calificar)

            SI OpcionSeleccionada == "CrearTarea" ENTONCES
                nueva_tarea = FormularioNuevaTarea()
                GuardarTarea(nueva_tarea)
                NotificarAlumnos(nueva_tarea.curso_id)
            ELSIF OpcionSeleccionada == "Calificar" ENTONCES
                GuardarNotaYRetroalimentacion(entrega_id, nota, feedback)
            FIN SI

        // ------------------------------------------------
        // ROL: COORDINADOR
        // ------------------------------------------------
        CASO "Coordinador":
            CargarVista("Dashboard_Coordinador")

            // Datos del Inicio
            resumen_docentes = ObtenerListaProfesores()
            horarios_generales = ObtenerHorariosInstitucionales()

            MostrarPantalla(resumen_docentes, horarios_generales)

            SI OpcionSeleccionada == "GestionarCursos" ENTONCES
                EjecutarModuloAdministrativo()
            FIN SI

    FIN SEGUN

FIN