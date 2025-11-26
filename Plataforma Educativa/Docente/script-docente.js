/*********************************
 * 1. Datos de Cursos del Docente
 *********************************/
// Cursos con ownerEmail — asegúrate de que los ids coinciden con los del estudiante
// Cursos sincronizados con `Estudiante/script.js` (mismos ids y nombres)
const cursosDocente = [
    { id: 1, nombre: "Introducción a HTML y CSS", codigo: "HTML101", grupo: "GR1CC_2025-2", ownerEmail: 'lsanz@uni.edu' },
    { id: 2, nombre: "Diseño de Interfaces con Figma", codigo: "FIGMA201", grupo: "GR1SW_2025-2", ownerEmail: 'pgarcia@uni.edu' },
    { id: 3, nombre: "JavaScript Avanzado para Frontend", codigo: "JS301", grupo: "GR1CC_2025-2", ownerEmail: 'lsanz@uni.edu' },
    { id: 4, nombre: "Análisis de Datos con Python", codigo: "PYDATA401", grupo: "GR1CC_2025-2", ownerEmail: 'cmendoza@uni.edu' },
    { id: 5, nombre: "Principios de Usabilidad Web", codigo: "UX102", grupo: "GR1CC_2025-2", ownerEmail: 'pgarcia@uni.edu' }
];

// Guardar mapeo cursoId -> ownerEmail en localStorage para que otros módulos (estudiante) puedan notificar
const courseOwnerMap = {};
cursosDocente.forEach(c => { courseOwnerMap[c.id] = c.ownerEmail; });
localStorage.setItem('coursesOwner', JSON.stringify(courseOwnerMap));

// Guardar también información mínima de los cursos (id -> { nombre, codigo, grupo })
const coursesInfo = {};
cursosDocente.forEach(c => {
    coursesInfo[c.id] = { nombre: c.nombre, codigo: c.codigo, grupo: c.grupo };
});
localStorage.setItem('coursesInfo', JSON.stringify(coursesInfo));

// BroadcastChannel para notificaciones en tiempo real entre pestañas (si el navegador lo soporta)
let bc_channel = null;
try {
    if (typeof BroadcastChannel !== 'undefined') bc_channel = new BroadcastChannel('aprenderbuho_updates');
} catch (e) { bc_channel = null; }

/*********************************
 * 2. Datos del Docente (Simulado)
 *********************************/
let datosDocente = {
    nombre: "Prof. Carlos Mendoza",
    id: "D-002345",
    email: "cmendoza@uni.edu",
    departamento: "Ingeniería de Software"
};

// Lista dinámica de estudiantes para el curso abierto actualmente
let estudiantesCurso = [];
let currentCourseId = null;

// estructuras persistentes en localStorage:
// 'notas' : { [courseId]: { [email]: number|null } }
// 'asistencias' : { [courseId]: { [email]: boolean } }
if (!localStorage.getItem('notas')) localStorage.setItem('notas', JSON.stringify({}));
if (!localStorage.getItem('asistencias')) localStorage.setItem('asistencias', JSON.stringify({}));

/*********************************
 * 4. Archivos subidos
 *********************************/
let archivosSubidos = [];

/*********************************
 * 5. Referencias del DOM
 *********************************/
const notificacionDocente = document.getElementById("notificacion-docente");
const cursosDocenteElement = document.querySelector(".grid-cursos");
const panelCursoElement = document.getElementById("panel-curso");
const tituloCursoPanel = document.getElementById("titulo-curso-panel");
const listaArchivos = document.getElementById("lista-archivos");

/*********************************
 * Notificación Visual estilo Toast
 *********************************/
function mostrarNotificacionDocente(mensaje) {
    const div = document.createElement("div");
    div.className = "notificacion";
    div.textContent = mensaje;
    notificacionDocente.appendChild(div);
    setTimeout(() => div.remove(), 4000);
}

/*********************************
 * Tarjetas de cursos
 *********************************/
function crearCardCursoDocente(curso) {
    return `
        <div class="curso-card">
            <h3>${curso.nombre}</h3>
            <p><strong>${curso.codigo}</strong> – ${curso.grupo}</p>
            <button class="gestionar-btn" data-curso-id="${curso.id}">Gestionar Curso</button>
        </div>
    `;
}

/*********************************
 * Dibujar cursos asignados
 *********************************/
function dibujarCursosDocente() {
    cursosDocenteElement.innerHTML = "";
    // Si hay un docente en sesión, mostrar sólo sus cursos
    const raw = sessionStorage.getItem('currentUser');
    let visible = cursosDocente;
    if (raw) {
        try {
            const u = JSON.parse(raw);
            if (u.role === 'docente' && u.email) {
                visible = cursosDocente.filter(c => c.ownerEmail === u.email);
            }
        } catch (e) { /* ignore */ }
    }
    visible.forEach(curso => {
        cursosDocenteElement.innerHTML += crearCardCursoDocente(curso);
    });
    document.querySelectorAll(".gestionar-btn").forEach(btn => {
        btn.addEventListener("click", abrirPanelCurso);
    });
}

/*********************************
 * Abrir panel del curso
 *********************************/
function abrirPanelCurso(event) {
    const cursoId = parseInt(event.target.dataset.cursoId);
    currentCourseId = String(cursoId);
    const curso = cursosDocente.find(c => c.id === cursoId);
    tituloCursoPanel.textContent = curso.nombre;
    panelCursoElement.style.display = "block";
    window.scrollTo({ top: 0, behavior: "smooth" });

    mostrarNotificacionDocente(`Gestionando: ${curso.nombre}`);

    // Reconstruir la lista de estudiantes para este curso a partir de las matriculas globales
    const matriculas = JSON.parse(localStorage.getItem('matriculas') || '{}');
    const estudiantesGlobal = JSON.parse(localStorage.getItem('estudiantes') || '[]');
    const emails = matriculas[cursoId] || [];
    estudiantesCurso = emails.map((email, idx) => {
        const s = estudiantesGlobal.find(st => st.email.toLowerCase() === email.toLowerCase());
        return {
            id: s ? s.id : `E-${1000 + idx}`,
            nombre: s ? s.nombre : email,
            correo: email,
            estado: 'Activo'
        };
    });

    inicializarTablaEstudiantes();
    inicializarTablaAsistencias();
    inicializarTablaNotas();
    inicializarBotonesRevisar();
    // Mostrar notas del docente (resumen) — opcional: no sobresaturar la UI
}

/*********************************
 * Cerrar panel
 *********************************/
function cerrarPanel() {
    panelCursoElement.style.display = "none";
}

/*********************************
 * Inicializar tabla de estudiantes
 *********************************/
function inicializarTablaEstudiantes() {
    const tabla = document.getElementById("tabla-estudiantes");
    tabla.innerHTML = "<tr><th>Nombre</th><th>Correo</th><th>Estado</th></tr>";
    estudiantesCurso.forEach(est => {
        tabla.innerHTML += `<tr>
            <td>${est.nombre}</td>
            <td>${est.correo}</td>
            <td>${est.estado}</td>
        </tr>`;
    });
}

/*********************************
 * Inicializar tabla de asistencias
 *********************************/
function inicializarTablaAsistencias() {
    const tabla = document.getElementById("tabla-asistencias");
    tabla.innerHTML = "<tr><th>Alumno</th><th>Asistencia</th></tr>";
    const asistenciasGlobal = JSON.parse(localStorage.getItem('asistencias') || '{}');
    const cursoAsist = (currentCourseId && asistenciasGlobal[currentCourseId]) ? asistenciasGlobal[currentCourseId] : {};
    estudiantesCurso.forEach(est => {
        const checked = !!cursoAsist[est.correo];
        tabla.innerHTML += `<tr>
            <td>${est.nombre}</td>
            <td><input type="checkbox" class="asistencia-check" ${checked ? 'checked' : ''} /></td>
        </tr>`;
    });

    document.getElementById("btn-guardar-asistencias").onclick = () => {
        const checks = document.querySelectorAll('.asistencia-check');
        const asistencias = JSON.parse(localStorage.getItem('asistencias') || '{}');
        if (!currentCourseId) return mostrarNotificacionDocente('Curso no seleccionado');
        if (!asistencias[currentCourseId]) asistencias[currentCourseId] = {};
        estudiantesCurso.forEach((est, i) => {
            const key = (est.correo || '').toLowerCase();
            asistencias[currentCourseId][key] = !!checks[i].checked;
        });
        localStorage.setItem('asistencias', JSON.stringify(asistencias));
        mostrarNotificacionDocente("Asistencias registradas correctamente ✔");
        try {
            if (bc_channel) bc_channel.postMessage({ type: 'asistencias_guardadas', courseId: currentCourseId });
        } catch (e) { /* ignore */ }
    };
}

/*********************************
 * Inicializar tabla de notas con límite 0-10
 *********************************/
function inicializarTablaNotas() {
    const tabla = document.getElementById("tabla-notas");
    tabla.innerHTML = "<tr><th>Alumno</th><th>Nota</th></tr>";
    estudiantesCurso.forEach(est => {
        // Si ya existe una nota guardada en el objeto del estudiante, la colocamos como valor inicial
        // buscar nota persistida por curso
        const notasGlobal = JSON.parse(localStorage.getItem('notas') || '{}');
        const valorNota = (currentCourseId && notasGlobal[currentCourseId] && notasGlobal[currentCourseId][est.correo] !== undefined) ? notasGlobal[currentCourseId][est.correo] : ((est.nota !== undefined && est.nota !== null) ? est.nota : "");
        tabla.innerHTML += `<tr>
            <td>${est.nombre}</td>
            <td><input type="number" class="nota-input" min="0" max="10" value="${valorNota}" /></td>
        </tr>`;
    });

    // Guardar notas: leer las entradas y persistirlas en el arreglo estudiantesCurso
    document.getElementById("btn-guardar-notas").onclick = () => {
        const inputs = document.querySelectorAll('.nota-input');
        let guardadas = 0;
        const notas = JSON.parse(localStorage.getItem('notas') || '{}');
        if (!currentCourseId) return mostrarNotificacionDocente('Curso no seleccionado');
        if (!notas[currentCourseId]) notas[currentCourseId] = {};
        inputs.forEach((input, i) => {
            let v = input.value;
            const key = (estudiantesCurso[i].correo || '').toLowerCase();
            if (v === "") {
                estudiantesCurso[i].nota = null; // Sin registrar
                notas[currentCourseId][key] = null;
            } else {
                // normalizar a número dentro de 0-10
                let n = Number(v);
                if (isNaN(n)) n = null;
                else if (n < 0) n = 0;
                else if (n > 10) n = 10;
                estudiantesCurso[i].nota = n;
                notas[currentCourseId][key] = n;
                if (n !== null) guardadas++;
            }
        });
        localStorage.setItem('notas', JSON.stringify(notas));

        mostrarNotificacionDocente(`Notas guardadas correctamente 📝 (${guardadas} registradas)`);
        try {
            if (bc_channel) bc_channel.postMessage({ type: 'notas_guardadas', courseId: currentCourseId });
        } catch (e) { /* ignore */ }
        // Mantener los valores visibles (inputs ya tienen los valores)
    };
}

/*********************************
 * Revisar asistencias y notas
 *********************************/
function inicializarBotonesRevisar() {
    const btnRevisarAsistencias = document.getElementById("btn-revisar-asistencias");
    btnRevisarAsistencias.onclick = () => {
        const checks = document.querySelectorAll(".asistencia-check");
        let reporte = "Registro de Asistencias:\n";
        estudiantesCurso.forEach((est, i) => {
            reporte += `${est.nombre}: ${checks[i].checked ? "Presente" : "Ausente"}\n`;
        });
        showCustomModal("Registro de Asistencias", reporte);
    };

    const btnRevisarNotas = document.getElementById("btn-revisar-notas");
    btnRevisarNotas.onclick = () => {
        const inputs = document.querySelectorAll(".nota-input");
        let reporte = "Registro de Notas:\n";
        estudiantesCurso.forEach((est, i) => {
            let valor = inputs[i].value;
            if (valor === "") valor = "Sin registrar";
            else if (valor < 0) valor = 0;
            else if (valor > 10) valor = 10;
            reporte += `${est.nombre}: ${valor}\n`;
        });
        showCustomModal("Registro de Notas", reporte);
    };
}

/*********************************
 * Publicar material
 *********************************/
function publicarMaterial() {
    const inputArchivo = document.getElementById("input-archivo");
    const archivo = inputArchivo.files[0];
    if (!archivo) {
        mostrarNotificacionDocente("Selecciona un archivo antes de publicar ❌");
        return;
    }

    const cursoActual = tituloCursoPanel.textContent;
    archivosSubidos.push({ archivo: archivo.name, curso: cursoActual });
    mostrarNotificacionDocente(`Archivo "${archivo.name}" publicado en "${cursoActual}" ✔`);

    inputArchivo.value = "";
    actualizarListaArchivos();
}

/*********************************
 * Mostrar lista de archivos subidos
 *********************************/
function actualizarListaArchivos() {
    if (archivosSubidos.length === 0) {
        listaArchivos.innerHTML = "<p>No hay archivos subidos aún.</p>";
        return;
    }

    let html = "<ul>";
    archivosSubidos.forEach(item => {
        html += `<li>Curso: ${item.curso} - Archivo: ${item.archivo}</li>`;
    });
    html += "</ul>";
    listaArchivos.innerHTML = html;
}

/*********************************
 * Inicialización
 *********************************/
document.addEventListener("DOMContentLoaded", () => {
    // Cargar docente en sesión si existe y actualizar perfil
    const raw = sessionStorage.getItem('currentUser');
    if (raw) {
        try {
            const u = JSON.parse(raw);
            if (u.role === 'docente') {
                datosDocente = Object.assign({}, datosDocente, { nombre: u.nombre || datosDocente.nombre, id: u.id || datosDocente.id, email: u.email || datosDocente.email, departamento: u.departamento || datosDocente.departamento });
                // actualizar DOM
                const elNombre = document.getElementById('nombre-docente');
                const elId = document.getElementById('id-docente');
                const elCorreo = document.getElementById('correo-docente');
                const elDept = document.getElementById('departamento-docente');
                if (elNombre) elNombre.textContent = datosDocente.nombre;
                if (elId) elId.textContent = datosDocente.id;
                if (elCorreo) elCorreo.textContent = datosDocente.email;
                if (elDept) elDept.textContent = datosDocente.departamento;
            }
        } catch (e) { /* ignore */ }
    }

    // Mostrar notificaciones pendientes para este docente (si las hay)
    try {
        const allNotifs = JSON.parse(localStorage.getItem('notificacionesDocente') || '{}');
        const misNotifs = allNotifs[datosDocente.email] || [];
        misNotifs.forEach(n => {
            if (n && n.message) mostrarNotificacionDocente(n.message);
            else if (typeof n === 'string') mostrarNotificacionDocente(n);
        });
        if (misNotifs.length > 0) {
            // limpiar las notificaciones ya mostradas para este docente
            delete allNotifs[datosDocente.email];
            localStorage.setItem('notificacionesDocente', JSON.stringify(allNotifs));
        }
    } catch (e) {
        console.warn('Error al leer notificaciones del docente:', e);
    }

    dibujarCursosDocente();

    document.getElementById("btn-publicar-material").addEventListener("click", publicarMaterial);
    document.querySelector(".cerrar-btn").addEventListener("click", cerrarPanel);

    document.getElementById("editar-perfil-btn").addEventListener("click", () => {
        showCustomModal("Editar Perfil (Simulado)", `Nombre: ${datosDocente.nombre}\nCorreo: ${datosDocente.email}`);
    });

    actualizarListaArchivos();
    // Logout button: redirige al login principal
    const logoutBtnDoc = document.getElementById('logout-btn-docente');
    if (logoutBtnDoc) {
        logoutBtnDoc.addEventListener('click', () => {
            // redirigir a la página principal de login
            window.location.href = '../Login-Principal/index-login.html';
        });
    }
});

/* === Modal personalizado === */
const customModal = document.getElementById('custom-modal');
const modalTitle = document.getElementById('modal-title');
const modalMessage = document.getElementById('modal-message');
const modalAccept = document.getElementById('modal-accept');
const modalOverlay = document.getElementById('modal-overlay');

function showCustomModal(title, message) {
    modalTitle.textContent = title;
    // message is a plain text string with newlines — use textContent to preserve them in <pre>
    modalMessage.textContent = message;
    customModal.classList.remove('hidden');
    modalAccept.focus();
}

function hideCustomModal() {
    customModal.classList.add('hidden');
}

modalAccept.addEventListener('click', hideCustomModal);
modalOverlay.addEventListener('click', hideCustomModal);

// Reemplazar los alert() usados anteriormente por el modal personalizado
// Actualizamos las funciones que usan alert en este archivo: buscar llamadas directas a alert(reporte)
// Se reemplazan en tiempo de ejecución por showCustomModal

// Interceptar y reemplazar las funciones que llaman a alert en inicializarBotonesRevisar
// (Para mayor claridad: ya modificamos las llamadas en esa función abajo)

