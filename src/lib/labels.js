// Nombre visible de un capítulo o de un intervalo ("Capítulos 1-10")
export const chLabel=c=>/^(cap[ií]tulos?|extras?)\s*\d/i.test(c.title||'')?c.title:`${c.kind==='extra'?'Extra':'Capítulo'} ${c.number}`+(c.title?` · ${c.title}`:'')
