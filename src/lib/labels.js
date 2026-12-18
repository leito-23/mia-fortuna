const AUTO=/^(cap[ií]tulos?|extras?)\s*\d+(?:\.\d+)?\s*[-–]\s*\d+(?:\.\d+)?\s*$/i
const NAMED=/^(cap[ií]tulos?|extras?)\s*\d/i

// Último número de un archivo: el "hasta" de un intervalo, o su propio número
// (si number_end aún no existe, lo lee del título "Capítulos 11-22")
export const chEnd=c=>{
  const a=Number(c.number),b=Number(c.number_end)
  if(b>a) return b
  const m=AUTO.test(c.title||'')&&(c.title||'').match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*$/)
  return m&&Number(m[2])>a?Number(m[2]):a}

// Nombre visible: un intervalo siempre sale como "Capítulos 1-10"
export const chLabel=c=>{
  const x=c.kind==='extra'?'Extra':'Capítulo',a=Number(c.number),b=chEnd(c)
  if(b>a){const t=c.title&&!NAMED.test(c.title)?c.title:'';return `${x}s ${a}-${b}`+(t?` · ${t}`:'')}
  return NAMED.test(c.title||'')?c.title:`${x} ${c.number}`+(c.title?` · ${c.title}`:'')}

// Cuántos capítulos reales representa un archivo (un intervalo 11-22 cuenta 12)
export const chCount=c=>{const b=chEnd(c),a=Number(c.number);return b>a?Math.floor(b)-Math.floor(a)+1:1}

// "Hasta dónde llega" una lista: 1-10 + 11-21 => 21
export const chUpTo=cs=>cs.length?Math.floor(Math.max(...cs.map(chEnd))):0
