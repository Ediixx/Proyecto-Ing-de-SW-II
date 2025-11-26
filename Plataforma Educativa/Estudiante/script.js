// 1. Datos de Cursos (Simulación de la Base de Datos)
const cursosDisponibles = [
    { id: 1, nombre: "Introducción a HTML y CSS", descripcion: "Aprende los fundamentos del desarrollo web.", docente: "Ana López", duracion: "4 semanas", categoria: "desarrollo", nivel: "basico" },
    { id: 2, nombre: "Diseño de Interfaces con Figma", descripcion: "Dominio de herramientas de prototipado UX/UI.", docente: "Pedro García", duracion: "6 semanas", categoria: "diseno", nivel: "intermedio" },
    { id: 3, nombre: "JavaScript Avanzado para Frontend", descripcion: "Conceptos avanzados para desarrolladores.", docente: "Laura Sanz", duracion: "8 semanas", categoria: "desarrollo", nivel: "avanzado" },
    { id: 4, nombre: "Análisis de Datos con Python", descripcion: "Explora el mundo de la ciencia de datos.", docente: "Marta Ruiz", duracion: "10 semanas", categoria: "datos", nivel: "avanzado" },
    { id: 5, nombre: "Principios de Usabilidad Web", descripcion: "Diseña experiencias de usuario eficientes.", docente: "Elena Vidal", duracion: "3 semanas", categoria: "diseno", nivel: "basico" },
];

/**
 * Sincroniza el catálogo local con la información de cursos publicada por el módulo Docente.
 * Lee `coursesInfo` y `coursesOwner` desde localStorage y añade/actualiza entradas en `cursosDisponibles`.
 */
function syncCursosFromCoursesInfo() {
    try {
        const coursesInfo = JSON.parse(localStorage.getItem('coursesInfo') || '{}');
        const courseOwners = JSON.parse(localStorage.getItem('coursesOwner') || '{}');
        const docentes = JSON.parse(localStorage.getItem('docentes') || '[]');

        for (const cid in coursesInfo) {
            const idNum = Number(cid);
            const existing = cursosDisponibles.find(c => Number(c.id) === idNum);
            const info = coursesInfo[cid] || {};
            const ownerEmail = courseOwners[cid];
            let docenteNombre = ownerEmail || 'Docente';
            if (ownerEmail && docentes.length > 0) {
                const d = docentes.find(x => x.email && x.email.toLowerCase() === ownerEmail.toLowerCase());
                if (d) docenteNombre = d.nombre;
            }

            if (existing) {
                // actualizar nombre del curso y docente si es necesario
                existing.nombre = info.nombre || existing.nombre;
                existing.docente = docenteNombre || existing.docente;
                if (info.codigo) existing.codigo = info.codigo;
                if (info.grupo) existing.grupo = info.grupo;
            } else {
                // agregar nuevo curso al catálogo
                cursosDisponibles.push({
                    id: idNum,
                    nombre: info.nombre || `Curso ${cid}`,
                    descripcion: info.codigo ? `Código: ${info.codigo}` : (info.grupo ? `Grupo: ${info.grupo}` : ''),
                    docente: docenteNombre,
                    duracion: 'Indefinida',
                    categoria: 'otros',
                    nivel: 'intermedio'
                });
            }
        }
    } catch (e) {
        console.warn('Error sincronizando cursos desde coursesInfo:', e);
    }
}

// Estado del Estudiante: será cargado desde la sesión si el usuario inició sesión
let datosEstudiante = {
    nombre: "Mira Solís",
    id: "E-004791",
    email: "mira.solis@uni.edu",
    nivel: "Pregrado",
    ingreso: "2023-08-15"
};

let cursosMatriculados = [];

// 3. Referencias del DOM
const catalogoElement = document.getElementById('catalogo-cursos');
const panelMatriculadosElement = document.getElementById('cursos-matriculados');
const mensajeVacioElement = document.getElementById('mensaje-vacio');
const notificacionAreaElement = document.getElementById('notificacion-area');
const selectCategoria = document.getElementById('categoria');
const selectNivel = document.getElementById('nivel');
const studentModal = document.getElementById('student-modal');
const studentModalOverlay = document.getElementById('student-modal-overlay');
const studentModalTitle = document.getElementById('student-modal-title');
const studentModalMessage = document.getElementById('student-modal-message');

// BroadcastChannel para recibir notificaciones en tiempo real cuando el docente guarde notas
let bc_channel = null;
try {
    if (typeof BroadcastChannel !== 'undefined') bc_channel = new BroadcastChannel('aprenderbuho_updates');
} catch (e) { bc_channel = null; }

/**
 * Muestra una notificación temporal al estudiante.
 * @param {string} mensaje - El texto a mostrar.
 */
function mostrarNotificacion(mensaje) {
    const notificacion = document.createElement('div');
    notificacion.className = 'notificacion';
    notificacion.textContent = mensaje;

    notificacionAreaElement.appendChild(notificacion);

    setTimeout(() => {
        notificacion.remove();
    }, 4000);
}

/**
 * Genera el HTML de la tarjeta de un curso.
 * @param {Object} curso - Objeto del curso.
 * @param {boolean} esMatriculado - Indica si el curso ya está en el panel del estudiante.
 * @returns {string} - El HTML de la tarjeta.
 */
function crearCardCurso(curso, esMatriculado) {
    const botonTexto = esMatriculado ? 'Matriculado ✔️' : 'Matricularse';
    const botonClase = esMatriculado ? 'matriculado' : 'matricular-btn';

    return `
        <div class="curso-card" data-id="${curso.id}">
            <h3>${curso.nombre}</h3>
            <p>${curso.descripcion}</p>
            <p><strong>Docente:</strong> ${curso.docente}</p>
            <p><strong>Duración:</strong> ${curso.duracion}</p>
            <p><strong>Categoría:</strong> ${curso.categoria}</p>
            <p><strong>Nivel:</strong> ${curso.nivel}</p>
            <button class="${botonClase}" data-curso-id="${curso.id}" ${esMatriculado ? 'disabled' : ''}>
                ${botonTexto}
            </button>
        </div>
    `;
}

/**
 * Dibuja el catálogo de cursos aplicando los filtros.
 */
function dibujarCatalogo() {
    catalogoElement.innerHTML = '';
    const filtroCategoria = selectCategoria.value;
    const filtroNivel = selectNivel.value;

    const cursosFiltrados = cursosDisponibles.filter(curso => {
        const porCategoria = filtroCategoria === 'todos' || curso.categoria === filtroCategoria;
        const porNivel = filtroNivel === 'todos' || curso.nivel === filtroNivel;
        return porCategoria && porNivel;
    });

    cursosFiltrados.forEach(curso => {
        const esMatriculado = cursosMatriculados.includes(curso.id);
        catalogoElement.innerHTML += crearCardCurso(curso, esMatriculado);
    });

    // Agregar event listeners a los botones de matrícula
    document.querySelectorAll('.matricular-btn').forEach(button => {
        button.addEventListener('click', manejarMatricula);
    });
}

/**
 * Dibuja los cursos en el panel de aprendizaje del estudiante.
 */
function dibujarPanelAprendizaje() {
    panelMatriculadosElement.innerHTML = '';

    if (cursosMatriculados.length === 0) {
        mensajeVacioElement.style.display = 'block';
    } else {
        mensajeVacioElement.style.display = 'none';
        cursosMatriculados.forEach(cursoId => {
            const curso = cursosDisponibles.find(c => c.id === cursoId);
            panelMatriculadosElement.innerHTML += `
                <div class="curso-card matriculado-panel" data-id="${curso.id}">
                    <h3>${curso.nombre}</h3>
                    <p>¡Matrícula confirmada!</p>
                    <p>Empieza tu aprendizaje con ${curso.docente}.</p>
                    <button class="desmatricular-btn" data-curso-id="${curso.id}">Desmatricular</button>
                </div>
            `;
        });

        // Agregar listeners a los botones de desmatricular
        document.querySelectorAll('.desmatricular-btn').forEach(btn => {
            btn.addEventListener('click', manejarDesmatricula);
        });
    }
}

/**
 * Mostrar las notas del estudiante extraídas de localStorage.notas
 */
function dibujarNotasEstudiante() {
    const cont = document.getElementById('lista-notas');
    if (!cont) return;
    const notasGlobal = JSON.parse(localStorage.getItem('notas') || '{}');
    const matriculas = JSON.parse(localStorage.getItem('matriculas') || '{}');
    const email = datosEstudiante.email;

    // Buscar todos los cursos donde el alumno está matriculado
    const cursosConNotas = [];
    for (const cid of Object.keys(matriculas)) {
        if (matriculas[cid] && matriculas[cid].includes(email)) {
                const curso = cursosDisponibles.find(c => String(c.id) === String(cid));
                let nota = null;
                if (notasGlobal[cid]) {
                    // intento directo
                    if (notasGlobal[cid][email] !== undefined) nota = notasGlobal[cid][email];
                    else {
                        // búsqueda insensible a mayúsculas en caso de diferencias en el guardado
                        const target = email.toLowerCase();
                        for (const k of Object.keys(notasGlobal[cid])) {
                            if (k && k.toLowerCase() === target) {
                                nota = notasGlobal[cid][k];
                                break;
                            }
                        }
                    }
                }
            cursosConNotas.push({ curso: curso ? curso.nombre : `Curso ${cid}`, nota });
        }
    }

    if (cursosConNotas.length === 0) {
        cont.innerHTML = '<p>Aún no tienes notas registradas.</p>';
        return;
    }

    let html = '<ul>';
    cursosConNotas.forEach(item => {
        html += `<li><strong>${item.curso}:</strong> ${item.nota === null ? 'Sin registrar' : item.nota}</li>`;
    });
    html += '</ul>';
    cont.innerHTML = html;
}

function showStudentModal(title, message) {
    if (studentModalTitle) studentModalTitle.textContent = title || 'Calificaciones';
    if (studentModalMessage) studentModalMessage.textContent = message || '';
    if (studentModal) studentModal.classList.remove('hidden');
    if (studentModal) studentModal.setAttribute('aria-hidden', 'false');
}

function hideStudentModal() {
    if (studentModal) studentModal.classList.add('hidden');
    if (studentModal) studentModal.setAttribute('aria-hidden', 'true');
}

function buildAndShowCalificaciones() {
    const notasGlobal = JSON.parse(localStorage.getItem('notas') || '{}');
    const matriculas = JSON.parse(localStorage.getItem('matriculas') || '{}');
    const email = (datosEstudiante.email || '').toLowerCase();
    let report = '';
    // Recorrer cursos donde está matriculado
    const cursos = cursosMatriculados && cursosMatriculados.length ? cursosMatriculados : Object.keys(matriculas).filter(cid => (matriculas[cid]||[]).map(e=>String(e).toLowerCase()).includes(email)).map(Number);
    if (!cursos || cursos.length === 0) report = 'No estás matriculado en ningún curso.';
    else {
        cursos.forEach(cid => {
            const curso = cursosDisponibles.find(c => Number(c.id) === Number(cid));
            const nombre = curso ? curso.nombre : `Curso ${cid}`;
            let nota = null;
            if (notasGlobal[cid]) {
                if (notasGlobal[cid][email] !== undefined) nota = notasGlobal[cid][email];
                else {
                    for (const k of Object.keys(notasGlobal[cid])) {
                        if (k && String(k).toLowerCase() === email) { nota = notasGlobal[cid][k]; break; }
                    }
                }
            }
            report += `${nombre}: ${nota === null || nota === undefined ? 'Sin registrar' : nota}\n`;
        });
    }
    showStudentModal('Revisar Calificaciones', report);
}

/**
 * Función que maneja el proceso de matrícula.
 * @param {Event} event - El evento de click en el botón.
 */
function manejarMatricula(event) {
    const cursoId = parseInt(event.target.dataset.cursoId);

    // cargar matriculas global desde localStorage
    const matriculas = JSON.parse(localStorage.getItem('matriculas') || '{}');

    if (cursosMatriculados.includes(cursoId)) {
        mostrarNotificacion("Ya estás matriculado en este curso.");
        return;
    }

    cursosMatriculados.push(cursoId);

    // agregar a matriculas global bajo la clave del curso
    const email = datosEstudiante.email;
    const emailLc = email.toLowerCase();
    if (!matriculas[cursoId]) matriculas[cursoId] = [];
    if (!matriculas[cursoId].map(e => e.toLowerCase()).includes(emailLc)) matriculas[cursoId].push(emailLc);
    localStorage.setItem('matriculas', JSON.stringify(matriculas));

    const cursoNombre = cursosDisponibles.find(c => c.id === cursoId).nombre;
    mostrarNotificacion(`¡Matrícula exitosa en "${cursoNombre}"!`);

    dibujarCatalogo();
    dibujarPanelAprendizaje();

    // Escuchar mensajes en tiempo real desde el docente (BroadcastChannel)
    if (bc_channel) {
        try {
            bc_channel.addEventListener('message', (ev) => {
                const data = ev.data || {};
                if (data.type === 'notas_guardadas') {
                    // actualizar vistas relevantes
                    dibujarNotasEstudiante();
                    dibujarPanelAprendizaje();
                }
                if (data.type === 'asistencias_guardadas') {
                    dibujarPanelAprendizaje();
                }
            });
        } catch (e) { /* ignore */ }
    }
    dibujarNotasEstudiante();
}

/**
 * Función que maneja la desmatriculación.
 * @param {Event} event - El evento de click en el botón.
 */
function manejarDesmatricula(event) {
    const cursoId = parseInt(event.target.dataset.cursoId);

    // Eliminar del array de matriculados
    cursosMatriculados = cursosMatriculados.filter(id => id !== cursoId);

    // actualizar matriculas global
    const matriculas = JSON.parse(localStorage.getItem('matriculas') || '{}');
    const email = datosEstudiante.email;
    const emailLc = email.toLowerCase();
    if (matriculas[cursoId]) {
        matriculas[cursoId] = matriculas[cursoId].filter(e => String(e).toLowerCase() !== emailLc);
        localStorage.setItem('matriculas', JSON.stringify(matriculas));
    }

    // eliminar nota persistida de este estudiante para este curso (si existe)
    const notas = JSON.parse(localStorage.getItem('notas') || '{}');
    if (notas[cursoId]) {
        const emailLc = email.toLowerCase();
        // eliminar clave exacta o case-insensitive
        let removed = false;
        if (notas[cursoId][email] !== undefined) { delete notas[cursoId][email]; removed = true; }
        for (const k of Object.keys(notas[cursoId])) {
            if (String(k).toLowerCase() === emailLc) { delete notas[cursoId][k]; removed = true; break; }
        }
        if (removed) {
            if (Object.keys(notas[cursoId]).length === 0) delete notas[cursoId];
            localStorage.setItem('notas', JSON.stringify(notas));
        }
    }

    // eliminar asistencia persistida de este estudiante para este curso (si existe)
    const asistencias = JSON.parse(localStorage.getItem('asistencias') || '{}');
    if (asistencias[cursoId]) {
        const emailLc = email.toLowerCase();
        let removedA = false;
        if (asistencias[cursoId][email] !== undefined) { delete asistencias[cursoId][email]; removedA = true; }
        for (const k of Object.keys(asistencias[cursoId])) {
            if (String(k).toLowerCase() === emailLc) { delete asistencias[cursoId][k]; removedA = true; break; }
        }
        if (removedA) {
            if (Object.keys(asistencias[cursoId]).length === 0) delete asistencias[cursoId];
            localStorage.setItem('asistencias', JSON.stringify(asistencias));
        }
    }

    // Notificar al docente propietario del curso sobre la desmatriculación
    try {
        const courseOwners = JSON.parse(localStorage.getItem('coursesOwner') || '{}');
        const ownerEmail = courseOwners[cursoId];
        if (ownerEmail) {
            const notifs = JSON.parse(localStorage.getItem('notificacionesDocente') || '{}');
            if (!notifs[ownerEmail]) notifs[ownerEmail] = [];
            const mensaje = `${datosEstudiante.nombre} (${email}) se desmatriculó del curso "${cursoNombre}" el ${new Date().toLocaleString()}`;
            notifs[ownerEmail].push({ message: mensaje, cursoId: cursoId, timestamp: Date.now() });
            localStorage.setItem('notificacionesDocente', JSON.stringify(notifs));
        }
    } catch (e) {
        console.warn('No se pudo notificar al docente:', e);
    }

    const cursoNombre = cursosDisponibles.find(c => c.id === cursoId).nombre;
    mostrarNotificacion(`Te has desmatriculado de "${cursoNombre}".`);

    dibujarCatalogo();
    dibujarPanelAprendizaje();
    dibujarNotasEstudiante();
}

// 4. Inicialización y Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    // Si hay un usuario en sesión, cargar sus datos
    const raw = sessionStorage.getItem('currentUser');
    if (raw) {
        try {
            const u = JSON.parse(raw);
            if (u.role === 'estudiante') {
                datosEstudiante = Object.assign({}, datosEstudiante, { nombre: u.nombre || datosEstudiante.nombre, id: u.id || datosEstudiante.id, email: u.email || datosEstudiante.email });
            }
        } catch (e) { /* ignore */ }
    }

    // inicializar cursosMatriculados desde matriculas global
    // sincronizar catálogo con cursos publicados por los docentes (si existen)
    syncCursosFromCoursesInfo();

    const matriculas = JSON.parse(localStorage.getItem('matriculas') || '{}');
    cursosMatriculados = [];
    const email = datosEstudiante.email;
    const emailLc = email.toLowerCase();
    for (const cid in matriculas) {
        if (Object.prototype.hasOwnProperty.call(matriculas, cid)) {
            try {
                const list = (matriculas[cid] || []).map(e => String(e).toLowerCase());
                if (list.includes(emailLc)) cursosMatriculados.push(Number(cid));
            } catch (err) { /* ignore malformed entries */ }
        }
    }

    // actualizar perfil en el DOM
    const nombreEl = document.getElementById('nombre-estudiante');
    const idEl = document.getElementById('id-estudiante');
    const emailEl = document.getElementById('email-estudiante');
    if (nombreEl) nombreEl.textContent = datosEstudiante.nombre;
    if (idEl) idEl.textContent = datosEstudiante.id;
    if (emailEl) emailEl.textContent = datosEstudiante.email;

    dibujarCatalogo();
    dibujarPanelAprendizaje();

    selectCategoria.addEventListener('change', dibujarCatalogo);
    selectNivel.addEventListener('change', dibujarCatalogo);

    const editarBtn = document.getElementById('editar-perfil-btn');
    editarBtn.addEventListener('click', () => {
        alert(`Función de Gestión de Información: Aquí se abriría un formulario para editar los datos de:\n- Nombre: ${datosEstudiante.nombre}\n\n(Esta es una simulación estática para la demo)`);
    });

    // Logout button: redirige al login principal
    const logoutBtnEst = document.getElementById('logout-btn-estudiante');
    if (logoutBtnEst) {
        logoutBtnEst.addEventListener('click', () => {
            window.location.href = '../Login-Principal/index-login.html';
        });
    }

    // Modal events
    if (studentModalOverlay) studentModalOverlay.addEventListener('click', hideStudentModal);

    // 'Mostrar mis notas' button (under Mis Notas section)
    const btnMostrarMisNotas = document.getElementById('btn-mostrar-mis-notas');
    if (btnMostrarMisNotas) {
        btnMostrarMisNotas.addEventListener('click', () => {
            dibujarNotasEstudiante();
            // scroll to the notes area for better visibility
            const lista = document.getElementById('lista-notas');
            if (lista && lista.scrollIntoView) lista.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }

    // Escuchar cambios en localStorage provenientes de otras pestañas (ej. docente guardó notas)
    window.addEventListener('storage', (e) => {
        if (!e) return;
        if (e.key === 'notas') {
            // las notas cambiaron — actualizar vista de 'Mis Notas' y panel si está abierto
            dibujarNotasEstudiante();
            dibujarPanelAprendizaje();
        }
        if (e.key === 'matriculas') {
            // matrícula cambió — actualizar catálogo y panel
            // volver a reconstruir cursosMatriculados desde matriculas global
            try {
                const matriculas = JSON.parse(localStorage.getItem('matriculas') || '{}');
                cursosMatriculados = [];
                const email = datosEstudiante.email;
                for (const cid in matriculas) {
                    if (Object.prototype.hasOwnProperty.call(matriculas, cid)) {
                        if (matriculas[cid].includes(email)) cursosMatriculados.push(Number(cid));
                    }
                }
            } catch (err) { /* ignore */ }
            dibujarCatalogo();
            dibujarPanelAprendizaje();
            dibujarNotasEstudiante();
        }
    });
});
