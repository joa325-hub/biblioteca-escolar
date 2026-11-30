// Configuración de Supabase
const SUPABASE_URL = "https://ocfptyryubzkmvltbvpn.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ZVnvjruX5bY2q2lQfACIYg_HW7crnvA";

const supabaseClient = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
);

const TABLA_LIBROS = "libros";
const TABLA_PRESTAMOS = "prestamos";

// Elementos de autenticación
const vistaLogin = document.querySelector("#vista-login");
const vistaApp = document.querySelector("#vista-app");
const sesionActiva = document.querySelector("#sesion-activa");
const correoUsuario = document.querySelector("#correo-usuario");
const formularioLogin = document.querySelector("#formulario-login");
const campoLoginCorreo = document.querySelector("#login-correo");
const campoLoginPassword = document.querySelector("#login-password");
const mensajeLogin = document.querySelector("#mensaje-login");
const botonCerrarSesion = document.querySelector("#boton-cerrar-sesion");

// Elementos del CRUD de libros
const formulario = document.querySelector("#formulario-libro");
const tituloFormulario = document.querySelector("#titulo-formulario");
const campoTitulo = document.querySelector("#titulo");
const campoAutor = document.querySelector("#autor");
const campoCategoria = document.querySelector("#categoria");
const campoCantidad = document.querySelector("#cantidad");
const cuerpoTabla = document.querySelector("#lista-libros");
const estadoVacio = document.querySelector("#estado-vacio");
const mensaje = document.querySelector("#mensaje");
const botonRecargar = document.querySelector("#boton-recargar");
const botonGuardar = formulario.querySelector('button[type="submit"]');
const botonCancelar = document.querySelector("#boton-cancelar");

// Elementos de búsqueda y filtros
const campoBuscarTexto = document.querySelector("#buscar-texto");
const selectFiltroCategoria = document.querySelector("#filtro-categoria");
const selectFiltroDisponibilidad = document.querySelector("#filtro-disponibilidad");

// Elementos de préstamos y devoluciones
const formularioPrestamo = document.querySelector("#formulario-prestamo");
const selectPrestamoLibro = document.querySelector("#prestamo-libro");
const campoPrestamoSolicitante = document.querySelector("#prestamo-solicitante");
const mensajePrestamo = document.querySelector("#mensaje-prestamo");
const cuerpoTablaPrestamos = document.querySelector("#lista-prestamos");
const prestamosVacio = document.querySelector("#prestamos-vacio");

// Estadísticas
const totalTitulos = document.querySelector("#total-titulos");
const totalEjemplares = document.querySelector("#total-ejemplares");
const totalDisponibles = document.querySelector("#total-disponibles");
const totalPrestamos = document.querySelector("#total-prestamos");

// Estado en memoria
let librosActuales = [];
let prestamosActuales = [];
let libroEnEdicionId = null;

function mostrarMensaje(elemento, texto, tipo = "exito") {
  elemento.textContent = texto;
  elemento.className = "mensaje " + tipo;
}

function actualizarVistaSesion(usuario) {
  if (usuario) {
    vistaLogin.hidden = true;
    vistaApp.hidden = false;
    sesionActiva.hidden = false;
    correoUsuario.textContent = usuario.email || "Usuario autenticado";
    cargarTodo();
  } else {
    vistaLogin.hidden = false;
    vistaApp.hidden = true;
    sesionActiva.hidden = true;
    correoUsuario.textContent = "";
    librosActuales = [];
    prestamosActuales = [];
    restablecerFormulario();
  }
}

async function iniciarSesion(evento) {
  evento.preventDefault();
  const email = campoLoginCorreo.value.trim();
  const password = campoLoginPassword.value;

  if (!email || !password) {
    mostrarMensaje(mensajeLogin, "Ingresa tu correo y contraseña.", "error");
    return;
  }

  const botonSubmit = formularioLogin.querySelector('button[type="submit"]');
  botonSubmit.disabled = true;
  mostrarMensaje(mensajeLogin, "Iniciando sesión...");

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password,
  });

  botonSubmit.disabled = false;

  if (error) {
    console.error("Error login:", error);
    mostrarMensaje(mensajeLogin, "No se pudo iniciar sesión: " + error.message, "error");
    return;
  }

  formularioLogin.reset();
  mostrarMensaje(mensajeLogin, "");
  actualizarVistaSesion(data.user);
}

async function cerrarSesion() {
  await supabaseClient.auth.signOut();
  actualizarVistaSesion(null);
}

function actualizarEstadisticas(libros, prestamos) {
  const ejemplares = libros.reduce((total, libro) => total + Number(libro.cantidad || 0), 0);
  const disponibles = libros.reduce((total, libro) => {
    const disp = libro.disponibles ?? libro.cantidad ?? 0;
    return total + Number(disp);
  }, 0);
  const activos = prestamos.filter((p) => p.estado === "prestado").length;

  totalTitulos.textContent = libros.length;
  totalEjemplares.textContent = ejemplares;
  totalDisponibles.textContent = disponibles;
  totalPrestamos.textContent = activos;
}

function actualizarOpcionesCategorias(libros) {
  const seleccionPrevia = selectFiltroCategoria.value || "todas";
  const categoriasUnicas = [
    ...new Set(
      libros
        .map((libro) => (libro.categoria || "").trim())
        .filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b, "es"));

  selectFiltroCategoria.replaceChildren();
  const opcionTodas = document.createElement("option");
  opcionTodas.value = "todas";
  opcionTodas.textContent = "Todas las categorías";
  selectFiltroCategoria.appendChild(opcionTodas);

  categoriasUnicas.forEach((cat) => {
    const opcion = document.createElement("option");
    opcion.value = cat;
    opcion.textContent = cat;
    selectFiltroCategoria.appendChild(opcion);
  });

  selectFiltroCategoria.value = categoriasUnicas.includes(seleccionPrevia)
    ? seleccionPrevia
    : "todas";
}

function actualizarSelectPrestamos(libros) {
  const seleccionPrevia = selectPrestamoLibro.value;
  selectPrestamoLibro.replaceChildren();

  const opcionDefault = document.createElement("option");
  opcionDefault.value = "";
  opcionDefault.textContent = "Selecciona un libro...";
  selectPrestamoLibro.appendChild(opcionDefault);

  libros.forEach((libro) => {
    const disp = Number(libro.disponibles ?? libro.cantidad ?? 0);
    if (disp > 0) {
      const opcion = document.createElement("option");
      opcion.value = libro.id;
      opcion.textContent = `${libro.titulo} (${disp} disp.)`;
      selectPrestamoLibro.appendChild(opcion);
    }
  });

  if (
    [...selectPrestamoLibro.options].some((opt) => opt.value === seleccionPrevia)
  ) {
    selectPrestamoLibro.value = seleccionPrevia;
  }
}

function obtenerLibrosFiltrados() {
  const texto = (campoBuscarTexto.value || "").trim().toLowerCase();
  const categoria = selectFiltroCategoria.value;
  const disponibilidad = selectFiltroDisponibilidad.value;

  return librosActuales.filter((libro) => {
    const titulo = (libro.titulo || "").toLowerCase();
    const autor = (libro.autor || "").toLowerCase();
    const catLibro = libro.categoria || "";
    const disp = Number(libro.disponibles ?? libro.cantidad ?? 0);

    const coincideTexto = !texto || titulo.includes(texto) || autor.includes(texto);
    const coincideCategoria = categoria === "todas" || catLibro === categoria;
    const coincideDisp =
      disponibilidad === "todos" ||
      (disponibilidad === "disponibles" && disp > 0) ||
      (disponibilidad === "agotados" && disp <= 0);

    return coincideTexto && coincideCategoria && coincideDisp;
  });
}

function mostrarLibros() {
  const librosFiltrados = obtenerLibrosFiltrados();
  cuerpoTabla.replaceChildren();

  librosFiltrados.forEach((libro) => {
    const fila = document.createElement("tr");
    const cantidad = Number(libro.cantidad || 0);
    const disponibles = Number(libro.disponibles ?? cantidad);

    const valores = [
      libro.titulo || "Sin título",
      libro.autor || "Autor no especificado",
      libro.categoria || "General",
      `${disponibles} / ${cantidad}`,
    ];

    valores.forEach((valor) => {
      const celda = document.createElement("td");
      celda.textContent = valor;
      fila.appendChild(celda);
    });

    const celdaAccion = document.createElement("td");
    const acciones = document.createElement("div");
    acciones.className = "acciones-tabla";

    const botonEditar = document.createElement("button");
    botonEditar.type = "button";
    botonEditar.className = "editar";
    botonEditar.dataset.accion = "editar";
    botonEditar.dataset.id = libro.id;
    botonEditar.textContent = "Editar";

    const botonEliminar = document.createElement("button");
    botonEliminar.type = "button";
    botonEliminar.className = "eliminar";
    botonEliminar.dataset.accion = "eliminar";
    botonEliminar.dataset.id = libro.id;
    botonEliminar.dataset.titulo = libro.titulo || "este libro";
    botonEliminar.textContent = "Eliminar";

    acciones.append(botonEditar, botonEliminar);
    celdaAccion.appendChild(acciones);
    fila.appendChild(celdaAccion);

    cuerpoTabla.appendChild(fila);
  });

  estadoVacio.hidden = librosFiltrados.length !== 0;
}

function mostrarPrestamos() {
  cuerpoTablaPrestamos.replaceChildren();

  prestamosActuales.forEach((prestamo) => {
    const fila = document.createElement("tr");
    const tituloLibro = prestamo.libros?.titulo || `Libro #${prestamo.libro_id}`;
    const fechaFormateada = prestamo.fecha_prestamo
      ? new Date(prestamo.fecha_prestamo).toLocaleDateString("es-MX")
      : "-";

    const celdaLibro = document.createElement("td");
    celdaLibro.textContent = tituloLibro;

    const celdaSolicitante = document.createElement("td");
    celdaSolicitante.textContent = prestamo.solicitante || "-";

    const celdaEstado = document.createElement("td");
    const badge = document.createElement("span");
    badge.className =
      prestamo.estado === "prestado" ? "badge badge-prestado" : "badge badge-devuelto";
    badge.textContent = prestamo.estado === "prestado" ? "Prestado" : "Devuelto";
    celdaEstado.appendChild(badge);

    const celdaFecha = document.createElement("td");
    celdaFecha.textContent = fechaFormateada;

    const celdaAccion = document.createElement("td");
    if (prestamo.estado === "prestado") {
      const botonDevolver = document.createElement("button");
      botonDevolver.type = "button";
      botonDevolver.className = "devolver";
      botonDevolver.dataset.accion = "devolver";
      botonDevolver.dataset.prestamoId = prestamo.id;
      botonDevolver.dataset.libroId = prestamo.libro_id;
      botonDevolver.textContent = "Devolver";
      celdaAccion.appendChild(botonDevolver);
    } else {
      celdaAccion.textContent = "Completado";
    }

    fila.append(celdaLibro, celdaSolicitante, celdaEstado, celdaFecha, celdaAccion);
    cuerpoTablaPrestamos.appendChild(fila);
  });

  prestamosVacio.hidden = prestamosActuales.length !== 0;
}

async function obtenerLibros() {
  const { data, error } = await supabaseClient
    .from(TABLA_LIBROS)
    .select("*")
    .order("id", { ascending: true });

  if (error) {
    console.error("Error de Supabase (libros):", error);
    mostrarMensaje(mensaje, "Error al cargar libros: " + error.message, "error");
    return false;
  }

  librosActuales = data || [];
  actualizarOpcionesCategorias(librosActuales);
  actualizarSelectPrestamos(librosActuales);
  mostrarLibros();
  actualizarEstadisticas(librosActuales, prestamosActuales);
  return true;
}

async function obtenerPrestamos() {
  const { data, error } = await supabaseClient
    .from(TABLA_PRESTAMOS)
    .select("id, libro_id, solicitante, estado, fecha_prestamo, fecha_devolucion, libros(titulo)")
    .order("id", { ascending: false });

  if (error) {
    console.error("Error de Supabase (préstamos):", error);
    mostrarMensaje(mensajePrestamo, "Error al cargar préstamos: " + error.message, "error");
    return false;
  }

  prestamosActuales = data || [];
  mostrarPrestamos();
  actualizarEstadisticas(librosActuales, prestamosActuales);
  return true;
}

async function cargarTodo() {
  mostrarMensaje(mensaje, "Sincronizando datos...");
  const okLibros = await obtenerLibros();
  const okPrestamos = await obtenerPrestamos();
  if (okLibros && okPrestamos) {
    mostrarMensaje(mensaje, "Datos sincronizados correctamente.");
  }
}

function leerLibroDelFormulario() {
  const titulo = campoTitulo.value.trim();
  const autor = campoAutor.value.trim();
  const categoria = campoCategoria.value.trim();
  const cantidad = Number(campoCantidad.value);

  if (!titulo) {
    mostrarMensaje(mensaje, "Escribe el título del libro.", "error");
    campoTitulo.focus();
    return null;
  }

  if (!autor) {
    mostrarMensaje(mensaje, "Escribe el nombre del autor.", "error");
    campoAutor.focus();
    return null;
  }

  if (!categoria) {
    mostrarMensaje(mensaje, "Escribe la categoría del libro.", "error");
    campoCategoria.focus();
    return null;
  }

  if (
    campoCantidad.value === "" ||
    !Number.isInteger(cantidad) ||
    cantidad < 0
  ) {
    mostrarMensaje(
      mensaje,
      "La cantidad debe ser un número entero mayor o igual a cero.",
      "error",
    );
    campoCantidad.focus();
    return null;
  }

  return { titulo, autor, categoria, cantidad };
}

function restablecerFormulario() {
  libroEnEdicionId = null;
  formulario.reset();
  tituloFormulario.textContent = "Registrar libro";
  botonGuardar.textContent = "Guardar libro";
  botonGuardar.disabled = false;
  botonCancelar.hidden = true;
}

function iniciarEdicion(libro) {
  libroEnEdicionId = Number(libro.id);
  campoTitulo.value = libro.titulo || "";
  campoAutor.value = libro.autor || "";
  campoCategoria.value = libro.categoria || "";
  campoCantidad.value = Number(libro.cantidad || 0);

  tituloFormulario.textContent = "Editar libro #" + libro.id;
  botonGuardar.textContent = "Guardar cambios";
  botonCancelar.hidden = false;
  mostrarMensaje(mensaje, "Editando: " + (libro.titulo || "libro"));
  campoTitulo.focus();
}

async function insertarLibro(libro) {
  botonGuardar.disabled = true;
  mostrarMensaje(mensaje, "Guardando libro...");

  const { error } = await supabaseClient.from(TABLA_LIBROS).insert({
    ...libro,
    disponibles: libro.cantidad,
  });

  botonGuardar.disabled = false;

  if (error) {
    console.error("Error INSERT:", error);
    mostrarMensaje(mensaje, "No se pudo guardar: " + error.message, "error");
    return;
  }

  restablecerFormulario();
  await obtenerLibros();
  mostrarMensaje(mensaje, "Libro agregado correctamente.");
}

async function actualizarLibro(id, libro) {
  botonGuardar.disabled = true;
  mostrarMensaje(mensaje, "Actualizando libro...");

  const anterior = librosActuales.find((item) => Number(item.id) === Number(id));
  const dispActual = Number(anterior?.disponibles ?? libro.cantidad);

  const { error } = await supabaseClient
    .from(TABLA_LIBROS)
    .update({
      ...libro,
      disponibles: Math.min(dispActual, libro.cantidad),
    })
    .eq("id", id);

  botonGuardar.disabled = false;

  if (error) {
    console.error("Error UPDATE:", error);
    mostrarMensaje(mensaje, "No se pudo actualizar: " + error.message, "error");
    return;
  }

  restablecerFormulario();
  await obtenerLibros();
  mostrarMensaje(mensaje, "Libro actualizado correctamente.");
}

async function procesarFormulario(evento) {
  evento.preventDefault();
  const libro = leerLibroDelFormulario();
  if (!libro) return;

  if (libroEnEdicionId === null) {
    await insertarLibro(libro);
  } else {
    await actualizarLibro(libroEnEdicionId, libro);
  }
}

async function eliminarLibro(id, titulo, boton) {
  if (!window.confirm(`¿Eliminar '${titulo}'? También se eliminarán sus préstamos asociados.`)) {
    return;
  }

  boton.disabled = true;
  mostrarMensaje(mensaje, "Eliminando libro...");

  const { error } = await supabaseClient.from(TABLA_LIBROS).delete().eq("id", id);

  if (error) {
    console.error("Error DELETE:", error);
    boton.disabled = false;
    mostrarMensaje(mensaje, "No se pudo eliminar: " + error.message, "error");
    return;
  }

  if (libroEnEdicionId === id) {
    restablecerFormulario();
  }

  await obtenerLibros();
  await obtenerPrestamos();
  mostrarMensaje(mensaje, "Libro eliminado correctamente.");
}

async function registrarPrestamo(evento) {
  evento.preventDefault();
  const libroId = Number(selectPrestamoLibro.value);
  const solicitante = campoPrestamoSolicitante.value.trim();

  if (!Number.isInteger(libroId) || libroId <= 0) {
    mostrarMensaje(mensajePrestamo, "Selecciona un libro con copias disponibles.", "error");
    selectPrestamoLibro.focus();
    return;
  }

  if (!solicitante) {
    mostrarMensaje(mensajePrestamo, "Escribe el nombre del solicitante.", "error");
    campoPrestamoSolicitante.focus();
    return;
  }

  const libro = librosActuales.find((item) => Number(item.id) === libroId);
  const dispActual = Number(libro?.disponibles ?? 0);

  if (!libro || dispActual <= 0) {
    mostrarMensaje(mensajePrestamo, "No hay copias disponibles de este libro.", "error");
    return;
  }

  const botonPrestamo = formularioPrestamo.querySelector('button[type="submit"]');
  botonPrestamo.disabled = true;
  mostrarMensaje(mensajePrestamo, "Registrando préstamo...");

  const { error: errorInsert } = await supabaseClient
    .from(TABLA_PRESTAMOS)
    .insert({
      libro_id: libroId,
      solicitante,
      estado: "prestado",
    });

  if (errorInsert) {
    botonPrestamo.disabled = false;
    console.error("Error préstamo:", errorInsert);
    mostrarMensaje(mensajePrestamo, "Error al prestar: " + errorInsert.message, "error");
    return;
  }

  const { error: errorUpdate } = await supabaseClient
    .from(TABLA_LIBROS)
    .update({ disponibles: dispActual - 1 })
    .eq("id", libroId);

  botonPrestamo.disabled = false;

  if (errorUpdate) {
    console.error("Error actualizando disponibles:", errorUpdate);
    mostrarMensaje(mensajePrestamo, "Préstamo guardado, pero falló actualizar copias.", "error");
    return;
  }

  formularioPrestamo.reset();
  await obtenerLibros();
  await obtenerPrestamos();
  mostrarMensaje(mensajePrestamo, "Préstamo registrado correctamente.");
}

async function devolverPrestamo(prestamoId, libroId, boton) {
  boton.disabled = true;
  mostrarMensaje(mensajePrestamo, "Registrando devolución...");

  const { error: errorUpdatePrestamo } = await supabaseClient
    .from(TABLA_PRESTAMOS)
    .update({
      estado: "devuelto",
      fecha_devolucion: new Date().toISOString(),
    })
    .eq("id", prestamoId);

  if (errorUpdatePrestamo) {
    boton.disabled = false;
    console.error("Error devolución:", errorUpdatePrestamo);
    mostrarMensaje(mensajePrestamo, "No se pudo devolver: " + errorUpdatePrestamo.message, "error");
    return;
  }

  const libro = librosActuales.find((item) => Number(item.id) === Number(libroId));
  if (libro) {
    const cantidadTotal = Number(libro.cantidad || 0);
    const dispActual = Number(libro.disponibles ?? 0);
    const nuevaDisp = Math.min(cantidadTotal, dispActual + 1);

    await supabaseClient
      .from(TABLA_LIBROS)
      .update({ disponibles: nuevaDisp })
      .eq("id", libroId);
  }

  await obtenerLibros();
  await obtenerPrestamos();
  mostrarMensaje(mensajePrestamo, "Devolución registrada y copia restaurada.");
}

// Eventos
formularioLogin.addEventListener("submit", iniciarSesion);
botonCerrarSesion.addEventListener("click", cerrarSesion);
formulario.addEventListener("submit", procesarFormulario);
formularioPrestamo.addEventListener("submit", registrarPrestamo);
botonRecargar.addEventListener("click", cargarTodo);

campoBuscarTexto.addEventListener("input", mostrarLibros);
selectFiltroCategoria.addEventListener("change", mostrarLibros);
selectFiltroDisponibilidad.addEventListener("change", mostrarLibros);

botonCancelar.addEventListener("click", () => {
  restablecerFormulario();
  mostrarMensaje(mensaje, "Modo edición cancelado.");
  campoTitulo.focus();
});

cuerpoTabla.addEventListener("click", (e) => {
  const boton = e.target.closest("button[data-accion]");
  if (!boton || !cuerpoTabla.contains(boton)) return;

  const id = Number(boton.dataset.id);
  const libro = librosActuales.find((element) => Number(element.id) === id);

  if (!Number.isInteger(id) || !libro) {
    mostrarMensaje(mensaje, "El libro no tiene un ID válido.", "error");
    return;
  }

  if (boton.dataset.accion === "editar") {
    iniciarEdicion(libro);
  } else if (boton.dataset.accion === "eliminar") {
    eliminarLibro(id, libro.titulo || "ese libro", boton);
  }
});

cuerpoTablaPrestamos.addEventListener("click", (e) => {
  const boton = e.target.closest("button[data-accion='devolver']");
  if (!boton || !cuerpoTablaPrestamos.contains(boton)) return;

  const prestamoId = Number(boton.dataset.prestamoId);
  const libroId = Number(boton.dataset.libroId);
  devolverPrestamo(prestamoId, libroId, boton);
});

// Verificar sesión inicial
(async function init() {
  const { data } = await supabaseClient.auth.getSession();
  actualizarVistaSesion(data?.session?.user || null);
})();
