const CORE_URL = "http://localhost:8080/api";

// Estado de edición: null = modo crear, objeto = registro cargado para actualizar
let registroEnEdicion = null;

const ENDPOINTS_POR_MODO = { per: "perfiles", aut: "autores", cat: "categorias", lib: "libros" };

document.addEventListener("DOMContentLoaded", () => {
    inicializarTabs();
    sincronizarTodo();
});

// ==========================================
// UI: Tabs animados (Formularios y Listas)
// ==========================================

function inicializarTabs() {
    moverIndicador(document.querySelector('#tabs-form .tab-btn.active'), 'indicator-form');
    moverIndicador(document.querySelector('#tabs-grid .tab-btn.active'), 'indicator-grid');
    moverIndicador(document.querySelector('#tabs-modo .tab-btn.active'), 'indicator-modo');
    window.addEventListener('resize', () => {
        moverIndicador(document.querySelector('#tabs-form .tab-btn.active'), 'indicator-form');
        moverIndicador(document.querySelector('#tabs-grid .tab-btn.active'), 'indicator-grid');
        moverIndicador(document.querySelector('#tabs-modo .tab-btn.active'), 'indicator-modo');
    });
}

function moverIndicador(btn, indicatorId) {
    if (!btn) return;
    const indicador = document.getElementById(indicatorId);
    const contenedor = btn.parentElement;
    const rectBtn = btn.getBoundingClientRect();
    const rectCont = contenedor.getBoundingClientRect();
    indicador.style.width = `${rectBtn.width}px`;
    indicador.style.transform = `translateX(${rectBtn.left - rectCont.left}px)`;
}

function cambiarFormulario(btn) {
    const val = btn.dataset.valor;
    document.querySelectorAll('#tabs-form .tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    moverIndicador(btn, 'indicator-form');

    document.querySelectorAll('.form-section').forEach(el => el.classList.remove('active'));
    const seccion = document.getElementById(`form-${val}`);
    seccion.classList.add('active');
    seccion.classList.remove('entrada-anim');
    requestAnimationFrame(() => seccion.classList.add('entrada-anim'));

    ocultarFeedback('form-feedback');

    // Cambiar de entidad cancela cualquier edición en curso y vuelve siempre a modo crear
    registroEnEdicion = null;
    ocultarInsignia();
    document.getElementById('buscar-id').value = '';
    ocultarFeedback('buscador-feedback');

    const tabModoCrear = document.querySelector('#tabs-modo .tab-btn[data-valor="crear"]');
    if (tabModoCrear) cambiarModo(tabModoCrear);
}

// ==========================================
// SUB-MODO: Crear nuevo / Actualizar existente
// ==========================================

function cambiarModo(btn) {
    const val = btn.dataset.valor;
    document.querySelectorAll('#tabs-modo .tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    moverIndicador(btn, 'indicator-modo');

    const buscador = document.getElementById('buscador-actualizar');
    const btnGuardar = document.getElementById('btn-guardar');
    const formularios = document.getElementById('formularios-container');

    ocultarFeedback('form-feedback');
    ocultarFeedback('buscador-feedback');

    if (val === 'actualizar') {
        buscador.classList.add('visible');
        formularios.classList.add('bloqueado');
        btnGuardar.disabled = true;
        btnGuardar.innerHTML = `
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
            Guardar cambios`;
        if (!registroEnEdicion) limpiarCamposActivos();
    } else {
        buscador.classList.remove('visible');
        formularios.classList.remove('bloqueado');
        btnGuardar.disabled = false;
        btnGuardar.innerHTML = `
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
            Guardar nuevo`;
        registroEnEdicion = null;
        ocultarInsignia();
        limpiarCamposActivos();
        document.getElementById('buscar-id').value = '';
    }
}

function limpiarCamposActivos() {
    const mode = document.querySelector('#tabs-form .tab-btn.active').dataset.valor;
    document.querySelectorAll(`#form-${mode} input, #form-${mode} textarea`).forEach(i => i.value = '');
}

function mostrarInsignia(id) {
    const insignia = document.getElementById('insignia-edicion');
    document.getElementById('insignia-id').textContent = `#${id}`;
    insignia.classList.add('visible');
}

function ocultarInsignia() {
    document.getElementById('insignia-edicion').classList.remove('visible');
}

function cancelarEdicion() {
    registroEnEdicion = null;
    ocultarInsignia();
    document.getElementById('buscar-id').value = '';
    ocultarFeedback('buscador-feedback');
    limpiarCamposActivos();

    const tabModoActualizar = document.querySelector('#tabs-modo .tab-btn[data-valor="actualizar"]');
    if (tabModoActualizar && tabModoActualizar.classList.contains('active')) {
        const formularios = document.getElementById('formularios-container');
        const btnGuardar = document.getElementById('btn-guardar');
        formularios.classList.add('bloqueado');
        btnGuardar.disabled = true;
    }
}

// ==========================================
// BUSCAR REGISTRO POR ID (rellena el formulario)
// ==========================================

async function buscarRegistro() {
    const mode = document.querySelector('#tabs-form .tab-btn.active').dataset.valor;
    const endpoint = ENDPOINTS_POR_MODO[mode];
    const id = document.getElementById('buscar-id').value;

    ocultarFeedback('buscador-feedback');

    if (!id) {
        mostrarFeedback('buscador-feedback', 'alerta', "Ingresa un ID para buscar.");
        sacudirBuscador();
        return;
    }

    try {
        const r = await fetch(`${CORE_URL}/${endpoint}/${id}`);
        if (!r.ok) {
            registroEnEdicion = null;
            ocultarInsignia();
            document.getElementById('formularios-container').classList.add('bloqueado');
            document.getElementById('btn-guardar').disabled = true;
            mostrarFeedback('buscador-feedback', 'error', `No se encontró un registro con ID ${id} en '${endpoint}'.`);
            sacudirBuscador();
            return;
        }

        const data = await r.json();
        registroEnEdicion = { id, endpoint, mode };
        rellenarFormulario(mode, data);

        document.getElementById('formularios-container').classList.remove('bloqueado');
        document.getElementById('btn-guardar').disabled = false;
        mostrarInsignia(id);
        mostrarFeedback('buscador-feedback', 'exito', "Registro cargado. Edita los campos y guarda los cambios.");
    } catch (e) {
        mostrarFeedback('buscador-feedback', 'error', "Error de conexión con el servidor (Verifica CORS y que Spring esté corriendo).");
        sacudirBuscador();
    }
}

function sacudirBuscador() {
    const buscador = document.getElementById('buscador-actualizar');
    buscador.classList.remove('sacudir');
    requestAnimationFrame(() => buscador.classList.add('sacudir'));
}

function rellenarFormulario(mode, data) {
    switch (mode) {
        case 'per':
            document.getElementById("f-per-bio").value = data.biografia || '';
            document.getElementById("f-per-web").value = data.sitioWeb || '';
            break;
        case 'aut':
            document.getElementById("f-aut-nom").value = data.nombre || '';
            document.getElementById("f-aut-ape").value = data.apellido || '';
            document.getElementById("f-aut-nac").value = data.nacionalidad || '';
            document.getElementById("f-aut-per").value = data.perfil ? data.perfil.id : '';
            break;
        case 'cat':
            document.getElementById("f-cat-nom").value = data.nombre || '';
            document.getElementById("f-cat-desc").value = data.descripcion || '';
            break;
        case 'lib':
            document.getElementById("f-lib-tit").value = data.titulo || '';
            document.getElementById("f-lib-isbn").value = data.isbn || '';
            document.getElementById("f-lib-pre").value = data.precio ?? '';
            document.getElementById("f-lib-stock").value = data.stock ?? '';
            document.getElementById("f-lib-aut").value = data.autor ? data.autor.id : '';
            break;
    }
}

function cambiarLista(btn) {
    const val = btn.dataset.valor;
    document.querySelectorAll('#tabs-grid .tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    moverIndicador(btn, 'indicator-grid');

    document.querySelectorAll('.grid-section').forEach(el => el.classList.remove('active'));
    document.getElementById(`grid-${val}`).classList.add('active');
}

function sincronizarTodo() {
    cargarEntidad("perfiles", renderizarPerfiles);
    cargarEntidad("autores", renderizarAutores);
    cargarEntidad("categorias", renderizarCategorias);
    cargarEntidad("libros", renderizarLibros);
}

async function cargarEntidad(endpoint, renderCallback) {
    try {
        const r = await fetch(`${CORE_URL}/${endpoint}`);
        if (!r.ok) throw new Error("Error en red");
        renderCallback(await r.json());
    } catch (e) {
        renderCallback([]);
    }
}

// ==========================================
// RENDERIZADORES
// ==========================================

function crearTarjeta(contenedorId, data, templateFn, msjVacio, acento) {
    const contenedor = document.getElementById(contenedorId);
    contenedor.innerHTML = "";

    actualizarContador(contenedorId, Array.isArray(data) ? data.length : (data && !data.error ? 1 : 0));

    if (!data || data.length === 0 || data.error) {
        contenedor.innerHTML = `
            <div class="col-span-full estado-vacio">
                <svg class="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="1.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12.75V12A9.75 9.75 0 0112 2.25v0A9.75 9.75 0 0121.75 12v.75m-19.5 0v6a2.25 2.25 0 002.25 2.25h15a2.25 2.25 0 002.25-2.25v-6m-19.5 0h19.5" />
                </svg>
                <p>${msjVacio}</p>
            </div>`;
        return;
    }

    const lista = Array.isArray(data) ? data : [data];
    lista.forEach((item, i) => {
        const div = document.createElement("div");
        div.className = `ficha ficha-${acento}`;
        div.style.animationDelay = `${i * 45}ms`;
        div.innerHTML = templateFn(item);
        contenedor.appendChild(div);
    });
}

function actualizarContador(contenedorId, n) {
    const mapa = { 'grid-per': 'count-per', 'grid-aut': 'count-aut', 'grid-cat': 'count-cat', 'grid-lib': 'count-lib' };
    const el = document.getElementById(mapa[contenedorId]);
    if (el) el.textContent = n;
}

const renderizarPerfiles = (data) => crearTarjeta("grid-per", data, (p) => `
    <div class="ficha-sello">ID·${p.id}</div>
    <div class="ficha-cuerpo">
        <p class="ficha-bio">${p.biografia || 'Sin biografía registrada.'}</p>
        ${p.sitioWeb ? `<a href="${p.sitioWeb}" target="_blank" rel="noopener" class="ficha-link">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757M10.81 15.312a4.5 4.5 0 01-1.242-7.244l4.5-4.5a4.5 4.5 0 016.364 6.364l-1.757 1.757" /></svg>
            <span>${p.sitioWeb}</span>
        </a>` : '<span class="ficha-link-vacio">Sin sitio web</span>'}
    </div>
`, "No hay perfiles registrados todavía.", "per");

const renderizarAutores = (data) => crearTarjeta("grid-aut", data, (a) => `
    <div class="ficha-sello">ID·${a.id}</div>
    <div class="ficha-cuerpo">
        <div class="flex items-start justify-between gap-2">
            <h4 class="ficha-titulo">${a.nombre} ${a.apellido}</h4>
            <span class="ficha-tag">${a.nacionalidad || '—'}</span>
        </div>
        <p class="ficha-meta">Perfil vinculado: <strong>${a.perfil ? `#${a.perfil.id}` : 'Ninguno'}</strong></p>
    </div>
`, "No hay autores registrados todavía.", "aut");

const renderizarCategorias = (data) => crearTarjeta("grid-cat", data, (c) => `
    <div class="ficha-sello">ID·${c.id}</div>
    <div class="ficha-cuerpo">
        <h4 class="ficha-titulo">${c.nombre}</h4>
        <p class="ficha-bio">${c.descripcion || 'Sin descripción.'}</p>
    </div>
`, "No hay categorías registradas todavía.", "cat");

const renderizarLibros = (data) => crearTarjeta("grid-lib", data, (l) => `
    <div class="ficha-sello">ID·${l.id}</div>
    <div class="ficha-cuerpo">
        <h4 class="ficha-titulo truncate" title="${l.titulo}">${l.titulo}</h4>
        <p class="ficha-isbn">${l.isbn || 'Sin ISBN'}</p>
        <div class="ficha-pie">
            <div>
                <p class="ficha-meta">Autor: <strong>${l.autor ? `#${l.autor.id}` : '—'}</strong></p>
                <p class="ficha-precio">$${l.precio ?? '0.00'}</p>
            </div>
            <span class="ficha-stock ${(l.stock ?? 0) <= 0 ? 'ficha-stock-bajo' : ''}">Stock ${l.stock ?? 0}</span>
        </div>
    </div>
`, "No hay libros registrados todavía.", "lib");

// ==========================================
// FEEDBACK VISUAL (Toast-in-place)
// ==========================================

function mostrarFeedback(id, tipo, mensaje) {
    const el = document.getElementById(id);
    el.className = `feedback feedback-${tipo} feedback-visible`;
    el.textContent = mensaje;
}

function ocultarFeedback(id) {
    const el = document.getElementById(id);
    el.className = "feedback";
    el.textContent = "";
}

function sacudirFormulario(mode) {
    const seccion = document.getElementById(`form-${mode}`);
    seccion.classList.remove('sacudir');
    requestAnimationFrame(() => seccion.classList.add('sacudir'));
}

// ==========================================
// ACCIONES DE CREAR / MODIFICAR (EL CORE)
// ==========================================

async function ejecutarAccion() {
    const mode = document.querySelector('#tabs-form .tab-btn.active').dataset.valor;
    const isUpdate = registroEnEdicion !== null && registroEnEdicion.mode === mode;
    ocultarFeedback('form-feedback');

    let endpoint = ENDPOINTS_POR_MODO[mode];
    let payload = {};

    // Recolectar datos según el modo activo
    switch (mode) {
        case 'per':
            payload = {
                biografia: document.getElementById("f-per-bio").value,
                sitioWeb: document.getElementById("f-per-web").value
            };
            break;
        case 'aut':
            payload = {
                nombre: document.getElementById("f-aut-nom").value,
                apellido: document.getElementById("f-aut-ape").value,
                nacionalidad: document.getElementById("f-aut-nac").value
            };
            const perId = parseInt(document.getElementById("f-aut-per").value);
            if (perId) payload.perfil = { id: perId }; // Relación 1:1
            break;
        case 'cat':
            payload = {
                nombre: document.getElementById("f-cat-nom").value,
                descripcion: document.getElementById("f-cat-desc").value
            };
            break;
        case 'lib':
            payload = {
                titulo: document.getElementById("f-lib-tit").value,
                isbn: document.getElementById("f-lib-isbn").value,
                precio: parseFloat(document.getElementById("f-lib-pre").value) || null,
                stock: parseInt(document.getElementById("f-lib-stock").value) || null,
                categorias: [] // Prevenir NullPointerException en tabla intermedia
            };
            const autId = parseInt(document.getElementById("f-lib-aut").value);
            if (autId) payload.autor = { id: autId }; // Relación N:1
            break;
    }

    if (isUpdate && !registroEnEdicion.id) {
        mostrarFeedback('form-feedback', 'alerta', "Se requiere especificar el ID para actualizar.");
        sacudirFormulario(mode);
        return;
    }

    const url = isUpdate ? `${CORE_URL}/${endpoint}/${registroEnEdicion.id}` : `${CORE_URL}/${endpoint}`;

    try {
        const response = await fetch(url, {
            method: isUpdate ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            mostrarFeedback('form-feedback', 'exito', isUpdate
                ? `Registro #${registroEnEdicion.id} de '${endpoint}' actualizado exitosamente.`
                : `Registro en '${endpoint}' guardado exitosamente.`);
            sincronizarTodo();

            if (isUpdate) {
                cancelarEdicion();
            } else {
                limpiarCamposActivos();
            }
        } else {
            const errorData = await response.json();
            console.error("Errores Spring Boot:", errorData);
            mostrarFeedback('form-feedback', 'error', "Falló la validación. Revisa la consola (F12) para ver los mensajes de Spring.");
            sacudirFormulario(mode);
        }
    } catch (e) {
        mostrarFeedback('form-feedback', 'error', "Error de conexión con el servidor (Verifica CORS y que Spring esté corriendo).");
        sacudirFormulario(mode);
    }
}

// ==========================================
// BAJA DE DATOS (ELIMINADOR UNIVERSAL)
// ==========================================

async function eliminarEntidadGlobal() {
    const endpoint = document.getElementById("del-tipo").value;
    const id = document.getElementById("del-id").value;

    ocultarFeedback('purge-feedback');
    if (!id) {
        mostrarFeedback('purge-feedback', 'alerta', "Ingresa un ID para eliminar.");
        return;
    }

    try {
        const response = await fetch(`${CORE_URL}/${endpoint}/${id}`, { method: "DELETE" });

        if (response.ok) {
            mostrarFeedback('purge-feedback', 'exito', `ID ${id} eliminado de ${endpoint}.`);
            sincronizarTodo();
            document.getElementById("del-id").value = '';
        } else {
            mostrarFeedback('purge-feedback', 'error', "No se pudo eliminar (ID no encontrado o hay una restricción de llave foránea).");
        }
    } catch (e) {
        mostrarFeedback('purge-feedback', 'error', "Error al conectar con la base de datos.");
    }
}