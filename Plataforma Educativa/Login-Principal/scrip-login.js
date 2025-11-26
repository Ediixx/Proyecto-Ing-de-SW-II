// Usuarios de ejemplo (estudiantes) — los docentes se generan dinámicamente desde los cursos

const ESTUDIANTES_EJEMPLO = [
	{ id: 'E-0001', nombre: 'Juan Pérez', email: 'juan.perez@uni.edu' },
	{ id: 'E-0002', nombre: 'Ana Gómez', email: 'ana.gomez@uni.edu' },
	{ id: 'E-0003', nombre: 'Mira Solís', email: 'mira.solis@uni.edu' },
	{ id: 'E-0004', nombre: 'Luis Torres', email: 'luis.torres@uni.edu' }
];

// Ruta de destino por rol
const RUTAS = { docente: '../Docente/index-docente.html', estudiante: '../Estudiante/index.html' };

// Construir docentes a partir de localStorage.coursesOwner si está disponible
function buildDocentesFromCourses() {
	try {
		const courseOwners = JSON.parse(localStorage.getItem('coursesOwner') || '{}');
		const emails = Object.values(courseOwners || {}).filter(Boolean);
		const unique = Array.from(new Set(emails.map(e => e.toLowerCase())));
		if (unique.length === 0) return null;
		return unique.map((email, idx) => {
			const localPart = email.split('@')[0];
			// convertir 'nombre.apellido' -> 'Nombre Apellido'
			const nombre = localPart.split('.').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
			return { id: `D-${2000 + idx}`, nombre: `Prof. ${nombre}`, email, departamento: 'Departamento', passwordHint: localPart };
		});
	} catch (e) {
		return null;
	}
}

// Si no existen docentes en localStorage, intentar generarlos desde cursos; si no, crear una lista fija mínima
if (!localStorage.getItem('docentes')) {
	const fromCourses = buildDocentesFromCourses();
	if (fromCourses && fromCourses.length > 0) localStorage.setItem('docentes', JSON.stringify(fromCourses));
	else localStorage.setItem('docentes', JSON.stringify([
		{ id: 'D-002345', nombre: 'Prof. Carlos Mendoza', email: 'cmendoza@uni.edu', departamento: 'Ingeniería de Software', passwordHint: 'cmendoza' },
		{ id: 'D-004112', nombre: 'Prof. Laura Sanz', email: 'lsanz@uni.edu', departamento: 'Desarrollo Web', passwordHint: 'lsanz' },
		{ id: 'D-005678', nombre: 'Prof. Pedro García', email: 'pgarcia@uni.edu', departamento: 'Diseño UX', passwordHint: 'pgarcia' }
	]));
}
if (!localStorage.getItem('estudiantes')) localStorage.setItem('estudiantes', JSON.stringify(ESTUDIANTES_EJEMPLO));

// Estructura de matriculas: { "1": ["juan.perez@uni.edu"], ... }
if (!localStorage.getItem('matriculas')) localStorage.setItem('matriculas', JSON.stringify({}));

document.addEventListener('DOMContentLoaded', () => {
	const form = document.getElementById('login-form');
	const feedback = document.getElementById('login-feedback');

	form.addEventListener('submit', (e) => {
		e.preventDefault();
		feedback.textContent = '';

		const role = document.getElementById('role').value;
		const username = document.getElementById('username').value.trim();
		const password = document.getElementById('password').value;

		if (role === 'docente') {
			const docentes = JSON.parse(localStorage.getItem('docentes') || '[]');
			const match = docentes.find(d => d.email.toLowerCase() === username.toLowerCase());
			if (match && password === match.email.split('@')[0]) {
				// éxito
				sessionStorage.setItem('currentUser', JSON.stringify(Object.assign({}, match, { role: 'docente' })));
				feedback.style.color = '#0b5135';
				feedback.textContent = 'Ingresando...';
				setTimeout(() => window.location.href = RUTAS.docente, 400);
				return;
			}
		} else if (role === 'estudiante') {
			const estudiantes = JSON.parse(localStorage.getItem('estudiantes') || '[]');
			const match = estudiantes.find(s => s.email.toLowerCase() === username.toLowerCase());
			if (match && password === match.email.split('@')[0]) {
				sessionStorage.setItem('currentUser', JSON.stringify(Object.assign({}, match, { role: 'estudiante' })));
				feedback.style.color = '#0b5135';
				feedback.textContent = 'Ingresando...';
				setTimeout(() => window.location.href = RUTAS.estudiante, 400);
				return;
			}
		} else {
			feedback.textContent = 'Rol desconocido';
			return;
		}

		feedback.style.color = '#b00020';
		feedback.textContent = 'Usuario o contraseña incorrectos.';
	});

	// Mostrar lista de usuarios de prueba en un modal
	const btnShow = document.getElementById('btn-show-users');
	const usersModal = document.getElementById('users-modal');
	const usersOverlay = document.getElementById('users-overlay');
	const usersList = document.getElementById('users-list');
	const usersClose = document.getElementById('users-close');

	function buildUsersHtml() {
		const docentes = JSON.parse(localStorage.getItem('docentes') || '[]');
		const estudiantes = JSON.parse(localStorage.getItem('estudiantes') || '[]');
		const courseOwners = JSON.parse(localStorage.getItem('coursesOwner') || '{}');
		const coursesInfo = JSON.parse(localStorage.getItem('coursesInfo') || '{}');

		let html = '<h4>Docentes</h4>';
		if (docentes.length === 0) html += '<p>No hay docentes registrados.</p>';
		else {
			docentes.forEach(d => {
				const pwd = d.email.split('@')[0];
				html += `<div class="docente-item"><strong>${d.nombre}</strong> — ${d.email} / <code>${pwd}</code>`;

				// Listar cursos que dicta este docente (si hay cursosOwner)
				const cursosDeEste = [];
				for (const cid in courseOwners) {
					if (courseOwners[cid] && courseOwners[cid].toLowerCase() === d.email.toLowerCase()) {
						const info = coursesInfo[cid];
						const nombreCurso = info && info.nombre ? info.nombre : `Curso ${cid}`;
						cursosDeEste.push({ id: cid, nombre: nombreCurso });
					}
				}

				if (cursosDeEste.length > 0) {
					html += '<br/><small>Cursos:</small><ul class="cursos-list">';
					cursosDeEste.forEach(c => html += `<li>${c.nombre} <em>(id:${c.id})</em></li>`);
					html += '</ul>';
				}

				html += '</div>';
			});
		}

		html += '<h4>Estudiantes</h4>';
		if (estudiantes.length === 0) html += '<p>No hay estudiantes registrados.</p>';
		else {
			html += '<ul>';
			estudiantes.forEach(s => {
				const pwd = s.email.split('@')[0];
				html += `<li><strong>${s.nombre}</strong> — ${s.email} / <code>${pwd}</code></li>`;
			});
			html += '</ul>';
		}
		return html;
	}

	function showUsersModal() {
		if (!usersList) return;
		usersList.innerHTML = buildUsersHtml();
		usersModal.classList.remove('hidden');
	}

	function hideUsersModal() {
		if (!usersModal) return;
		usersModal.classList.add('hidden');
	}

	if (btnShow) btnShow.addEventListener('click', showUsersModal);
	if (usersClose) usersClose.addEventListener('click', hideUsersModal);
	if (usersOverlay) usersOverlay.addEventListener('click', hideUsersModal);
});
