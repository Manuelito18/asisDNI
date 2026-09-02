export const obtenerFecha = () => {
  const hoy = new Date();
  const formateador = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  let partes = formateador.formatToParts(hoy);
  const diaNombre = partes.find((p) => p.type === "weekday").value;
  const diaNum = partes.find((p) => p.type === "day").value;
  const mesNombre = partes.find((p) => p.type === "month").value;

  const diaCapitalizado =
    diaNombre.charAt(0).toUpperCase() + diaNombre.slice(1);

  const mesCapitalizado =
    mesNombre.charAt(0).toUpperCase() + mesNombre.slice(1);

  return `${diaCapitalizado}, ${diaNum} ${mesCapitalizado} `;
  //Lunes 10, Marzo
};

export const obtenerFechaCompleta = () => {
  const hoy = new Date();
  const formateador = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const partes = formateador.formatToParts(hoy);
  const diaNombre = partes.find((p) => p.type === "weekday").value;
  const diaNum = partes.find((p) => p.type === "day").value;
  const mesNombre = partes.find((p) => p.type === "month").value;
  const anio = partes.find((p) => p.type === "year").value;
  const diaCapitalizado =
    diaNombre.charAt(0).toUpperCase() + diaNombre.slice(1);
  const mesCapitalizado =
    mesNombre.charAt(0).toUpperCase() + mesNombre.slice(1);
  return `${diaCapitalizado} ${diaNum} de ${mesCapitalizado} del ${anio}`;
  // Lunes 10 de Enero del 2016
};

export const obtenerFechaNumAnio = () => {
  const hoy = new Date();
  // Configuramos el formateador para obtener todas las partes necesarias
  const formateador = new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const partes = formateador.formatToParts(hoy);
  const diaNum = partes.find((p) => p.type === "day").value;
  const mesNombre = partes.find((p) => p.type === "month").value;
  const anio = partes.find((p) => p.type === "year").value;

  // Retornamos el formato: "Lunes 4 de Enero del 2026"
  // Nota: En español los meses van en minúscula, pero si lo quieres con mayúscula:
  const mesCapitalizado =
    mesNombre.charAt(0).toUpperCase() + mesNombre.slice(1);
  return `${diaNum} de ${mesCapitalizado}, ${anio}`;
  // 10 de Enero, 2026
};

export const obtenerFechaDayText = () => {
  const hoy = new Date();
  // Configuramos el formateador para obtener todas las partes necesarias
  const formateador = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
  });
  const partes = formateador.formatToParts(hoy);
  const diaNombre = partes.find((p) => p.type === "weekday").value;

  return `${diaNombre}`;
  //Lunes
};

export const obtenerProximosDomingos = (cantidad = 5) => {
  const hoy = new Date();
  const resultado = [];
  const fecha = new Date(hoy);
  const diasHastaDomingo = (7 - fecha.getDay()) % 7;
  fecha.setDate(fecha.getDate() + diasHastaDomingo);

  for (let i = 0; i < cantidad; i++) {
    const dia = String(fecha.getDate()).padStart(2, "0");
    const mes = fecha
      .toLocaleString("es-ES", { month: "short" })
      .replace(".", "");
    // Compara la fecha completa (año, mes y día); comparar solo el día
    // marcaba como "hoy" el mismo número de día de otros meses.
    const esHoy = fecha.toDateString() === hoy.toDateString();
    const esProximo = resultado.length === 0 && !esHoy;
    resultado.push({ dia, mes: mes.toUpperCase(), esHoy, esProximo });
    fecha.setDate(fecha.getDate() + 7);
  }
  return resultado;
};
