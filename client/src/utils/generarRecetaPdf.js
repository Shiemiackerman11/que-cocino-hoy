// client/src/utils/generarRecetaPdf.js
import { jsPDF } from 'jspdf';

function nombreSeguro(texto) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'receta';
}

function htmlATexto(valor = '') {
  return String(valor ?? '')
    .replace(/<\s*(br|\/p|\/li|\/div|\/h\d)\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

function normalizarIngredientes(receta) {
  const ingredientes = receta.ingredientes ?? receta.extendedIngredients ?? [];

  return ingredientes.map((ingrediente) => {
    const medida = ingrediente.measures?.metric ?? {};
    const cantidad = ingrediente.cantidad
      ?? [medida.amount ?? ingrediente.amount, medida.unitShort ?? ingrediente.unit]
        .filter((parte) => parte !== undefined && parte !== null && parte !== '')
        .join(' ');
    const nombre = ingrediente.nombre
      ?? ingrediente.nameClean
      ?? ingrediente.name
      ?? ingrediente.originalName
      ?? ingrediente.original
      ?? '';

    return { cantidad: String(cantidad ?? '').trim(), nombre: String(nombre).trim() };
  }).filter((ingrediente) => ingrediente.nombre || ingrediente.cantidad);
}

function normalizarPasos(receta) {
  if (Array.isArray(receta.pasos) && receta.pasos.length) {
    return receta.pasos.map((paso, indice) => ({
      titulo: paso.titulo ?? paso.number ?? `Paso ${indice + 1}`,
      texto: htmlATexto(paso.texto ?? paso.step ?? ''),
    })).filter((paso) => paso.texto);
  }

  let numeroPaso = 0;
  const instrucciones = (receta.analyzedInstructions ?? []).flatMap((grupo) =>
    (grupo.steps ?? []).map((paso) => {
      numeroPaso += 1;
      return {
        titulo: `Paso ${paso.number ?? numeroPaso}${grupo.name ? ` - ${grupo.name}` : ''}`,
        texto: htmlATexto(paso.step ?? ''),
      };
    })
  ).filter((paso) => paso.texto);
  if (instrucciones.length) return instrucciones;

  const texto = htmlATexto(receta.instructions);
  if (!texto) return [];
  return texto.split('\n').filter(Boolean).map((paso, indice) => ({
    titulo: `Paso ${indice + 1}`,
    texto: paso,
  }));
}

function descargarArchivo(contenido, nombre, tipo) {
  const archivo = new Blob([contenido], { type: tipo });
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');

  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

async function calcularSHA256(bytes) {
  if (!globalThis.crypto?.subtle) {
    throw new Error('SHA-256 requiere un contexto seguro (HTTPS o localhost).');
  }

  const resultado = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(resultado), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}

/** Genera y descarga un PDF de receta y un archivo de comprobación SHA-256. */
export async function generarRecetaPdf(receta) {
  const titulo = receta?.titulo ?? receta?.title;
  if (typeof titulo !== 'string' || !titulo.trim()) {
    throw new Error('No se recibieron los datos de la receta.');
  }

  const ingredientes = normalizarIngredientes(receta);
  const pasos = normalizarPasos(receta);
  const pdf = new jsPDF();
  const margen = 20;
  const anchoTexto = pdf.internal.pageSize.getWidth() - margen * 2;
  const altoPagina = pdf.internal.pageSize.getHeight();
  const interlineado = 6;
  let y = 20;

  // Escribe texto ajustándolo al ancho y agrega páginas si hace falta.
  const escribir = (texto, opciones = {}) => {
    const { tamano = 11, espacioDespues = 2 } = opciones;
    if (texto === undefined || texto === null || String(texto).trim() === '') return;
    pdf.setFontSize(tamano);
    const lineas = pdf.splitTextToSize(String(texto), anchoTexto);

    for (const linea of lineas) {
      if (y + interlineado > altoPagina - margen) {
        pdf.addPage();
        y = margen;
      }
      pdf.text(linea, margen, y);
      y += interlineado;
    }
    y += espacioDespues;
  };

  escribir(titulo.trim(), { tamano: 20, espacioDespues: 4 });
  escribir(receta.categoria ?? receta.dishTypes?.[0] ?? 'Receta', { tamano: 12 });
  escribir(htmlATexto(receta.descripcionLarga ?? receta.descripcion ?? receta.summary));
  const tiempo = receta.tiempo ?? receta.readyInMinutes;
  if (tiempo) escribir(`Tiempo: ${tiempo} min`);
  const porciones = receta.porciones ?? receta.servings;
  if (porciones) escribir(`Porciones: ${porciones}`);
  if (receta.complejidad) escribir(`Complejidad: ${receta.complejidad}`, { espacioDespues: 6 });

  escribir('Ingredientes', { tamano: 15, espacioDespues: 2 });
  if (ingredientes.length) {
    for (const ingrediente of ingredientes) {
      escribir(`- ${[ingrediente.cantidad, ingrediente.nombre].filter(Boolean).join(' ')}`);
    }
  } else {
    escribir('No hay ingredientes disponibles.');
  }

  y += 4;
  escribir('Preparación', { tamano: 15, espacioDespues: 2 });
  if (pasos.length) {
    for (const [indice, paso] of pasos.entries()) {
      escribir(`${paso.titulo || `Paso ${indice + 1}`}: ${paso.texto}`, { espacioDespues: 3 });
    }
  } else {
    escribir('No hay instrucciones disponibles.');
  }

  const fuente = receta.fuente?.nombre;
  if (fuente) escribir(`Fuente: ${fuente}`);
  if (receta.fuente?.url) escribir(`URL de la fuente: ${receta.fuente.url}`);
  const spoonacularUrl = receta.spoonacularUrl ?? receta.spoonacularSourceUrl ?? 'https://spoonacular.com';
  escribir('Datos de recetas proporcionados por Spoonacular:');
  if (y + interlineado > altoPagina - margen) {
    pdf.addPage();
    y = margen;
  }
  pdf.setFontSize(11);
  pdf.textWithLink('spoonacular.com', margen, y, { url: spoonacularUrl });

  // Obtiene los bytes exactos que se guardarán en el PDF y calcula su huella.
  const bytesPdf = pdf.output('arraybuffer');
  const hash = await calcularSHA256(bytesPdf);
  const nombre = nombreSeguro(titulo);

  descargarArchivo(bytesPdf, `${nombre}.pdf`, 'application/pdf');
  descargarArchivo(`${hash}  ${nombre}.pdf\n`, `${nombre}.sha256`, 'text/plain');

  return hash;
}

