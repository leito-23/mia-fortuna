// Nombre visible de un capítulo o de un intervalo ("Capítulos 1-10")
export const chLabel=c=>/^(cap[ií]tulos?|extras?)\s*\d/i.test(c.title||'')?c.title:`${c.kind==='extra'?'Extra':'Capítulo'} ${c.number}`+(c.title?` · ${c.title}`:'')

// Cuántos capítulos reales representa un archivo (un intervalo 11-22 cuenta 12)
export const chCount=c=>Number(c.number_end)>Number(c.number)?Math.floor(c.number_end)-Math.floor(c.number)+1:1
