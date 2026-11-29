import { API_URL } from './config';

export class ErrorApi extends Error {
  constructor(mensaje, status = 0, codigo) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
  }
}

async function pedir(ruta, { metodo = 'GET', cuerpo, signal } = {}) {
  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      method: metodo,
      signal,
      headers: {
        ...(cuerpo ? { 'Content-Type': 'application/json' } : {}),
      },
      credentials: 'include', // Permite enviar y recibir la cookie HttpOnly
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ErrorApi('No se pudo conectar con el servidor. Revisa que esté encendido.');
  }

  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    throw new ErrorApi(
      datos.error || datos.mensaje || 'No se pudo completar la solicitud.',
      respuesta.status,
      datos.codigo
    );
  }
  return datos;
}

const consulta = (parametros) => {
  const params = new URLSearchParams();
  for (const [clave, valor] of Object.entries(parametros)) {
    if (valor !== undefined && valor !== null && valor !== '') params.set(clave, valor);
  }
  return params.toString();
};

export const obtenerCategorias = () => pedir('/spoonacular/categorias');
export const obtenerCategoria = (id) => pedir(`/spoonacular/categorias/${encodeURIComponent(id)}`);

export function buscarRecetas({ q, ingredientes = [], categoria, pagina = 1, limite = 12, signal } = {}) {
  const parametros = consulta({
    q,
    ingredientes: ingredientes.join(','),
    categoria,
    pagina,
    limite,
  });
  return pedir(`/spoonacular/recetas?${parametros}`, { signal });
}

export const obtenerRecetasPorCategoria = (categoriaId, opciones = {}) =>
  buscarRecetas({ ...opciones, categoria: categoriaId });

export const obtenerReceta = (id) => pedir(`/spoonacular/recetas/${encodeURIComponent(id)}`);

// ---------- Favoritos ----------
export const obtenerFavoritos = () => pedir('/favoritos');
export const agregarFavorito = (id) =>
  pedir('/favoritos', { metodo: 'POST', cuerpo: { spoonacular_id: Number(id) } });
export const quitarFavorito = (id) =>
  pedir(`/favoritos/${encodeURIComponent(id)}`, { metodo: 'DELETE' });

// ---------- Puntuaciones (Estrellas) ----------
export const puntuarReceta = (id, valor) =>
  pedir(`/recetas/${encodeURIComponent(id)}/puntuacion`, { metodo: 'POST', cuerpo: { valor } });

export const eliminarPuntuacion = (id) =>
  pedir(`/recetas/${encodeURIComponent(id)}/puntuacion`, { metodo: 'DELETE' });