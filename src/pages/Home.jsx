import {useEffect,useState} from 'react'
import {chLabel} from '../lib/labels'
import {Link,useSearchParams} from 'react-router-dom'
import {supabase,configured} from '../lib/supabase'
import {storage} from '../lib/storage'

// Imagen que reemplaza al "MF": pon tu archivo en la carpeta public con el nombre mf.png
const MF=import.meta.env.BASE_URL+'mf.png'
const Mf=()=><img className="mf" src={MF} alt="Mia Fortuna" onError={e=>{e.currentTarget.replaceWith(document.createTextNode('MF'))}}/>
export const STATUS={ongoing:'En emisión',finished:'Finalizado',paused:'Pausado'}
export function Cover({m}){
  const u=storage.url('covers',m.cover_path)
  return u?<img src={u} alt={`Portada de ${m.title}`} loading="lazy"/>:<div className="nocover"><Mf/></div>
}
export function Card({m}){
  return <Link to={`/manhwa/${m.slug}`} className="card">
    <div className="cov"><Cover m={m}/><span className="chip">{STATUS[m.status]}</span></div>
    <h3>{m.title}</h3><p>{m.chapter_count} cap.{m.genres?.[0]&&` · ${m.genres[0]}`}</p></Link>
}
const Item=({to,m,title,sub,on})=><Link to={to} className={'it'+(on?' on':'')}><span className="ic">{m?.cover_path?<img src={storage.url('covers',m.cover_path)} alt=""/>:<Mf/>}</span><div><b>{title}</b><small>{sub}</small></div></Link>
const cut=(s,n)=>!s?'':s.length>n?s.slice(0,n)+'…':s

export default function Home(){
  const [sp]=useSearchParams(); const q=(sp.get('q')||'').toLowerCase()
  const [list,setList]=useState(null),[ups,setUps]=useState([]),[genre,setGenre]=useState(''),[status,setStatus]=useState('')
  useEffect(()=>{(async()=>{
    const a=await supabase.from('manhwa_list').select('*').order('created_at',{ascending:false})
    const b=await supabase.from('chapters').select('id,number,number_end,title,kind,created_at,manhwas(slug,title,cover_path)').eq('published',true).order('created_at',{ascending:false}).limit(8)
    setList(a.data||[]);setUps(b.data||[])})()},[])
  useEffect(()=>{if(list&&(sp.get('q')||sp.get('cat')))document.getElementById('catalogo')?.scrollIntoView({behavior:'smooth'})},[list,sp])
  if(!configured) return <div className="empty"><h2>Falta configurar Supabase</h2><p>Revisa tu archivo <code>.env</code>.</p></div>
  if(!list) return <p className="empty">Cargando…</p>
  const genres=[...new Set(list.flatMap(m=>m.genres||[]))].sort()
  const filtered=list.filter(m=>(!q||`${m.title} ${m.alt_title||''}`.toLowerCase().includes(q))&&(!genre||m.genres?.includes(genre))&&(!status||m.status===status))
  const feats=list.filter(m=>m.featured), star=feats[0]||list[0]
  return <div className="home">
    <section className="banner">
      <div className="bt"><h1>{star?star.title:'Bienvenida a Mia Fortuna'}</h1>
        <p>{star?cut(star.synopsis,110):'Aún no hay manhwas publicados. Entra a "Privado" para subir el primero.'}</p>
        {star&&<Link className="w" to={`/manhwa/${star.slug}`}>Leer ahora</Link>}</div>
      {star&&<Link to={`/manhwa/${star.slug}`} className="bc"><Cover m={star}/></Link>}
    </section>

    <aside className="right">
      {ups.length>0&&<h3>Últimas actualizaciones</h3>}
      {ups.slice(0,4).map((u,i)=><Item key={u.id} to={`/read/${u.id}`} m={u.manhwas} title={u.manhwas?.title} sub={chLabel(u)} on={i===0}/>)}
      {feats.length>0&&<div className="dk"><h3>Destacados</h3>{feats.slice(0,3).map(m=><Item key={m.id} to={`/manhwa/${m.slug}`} m={m} title={m.title} sub={`${m.chapter_count} capítulos`}/>)}</div>}
    </aside>

    {list.length>0&&<section className="shelf"><h3>{feats.length?'Destacados':'Recién agregados'}</h3>
      <div className="rail">{(feats.length?feats:list).slice(0,10).map(m=><Link key={m.id} to={`/manhwa/${m.slug}`} className="rc"><div className="cov"><Cover m={m}/></div><span>{m.title}</span></Link>)}</div></section>}

    <section id="catalogo"><div className="bar"><h2>{q||genre||status?'Resultados':'Catálogo'}</h2>
      <select value={genre} onChange={e=>setGenre(e.target.value)} aria-label="Género"><option value="">Todos los géneros</option>{genres.map(g=><option key={g}>{g}</option>)}</select>
      <select value={status} onChange={e=>setStatus(e.target.value)} aria-label="Estado"><option value="">Todos los estados</option>{Object.entries(STATUS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
      {filtered.length?<div className="grid">{filtered.map(m=><Card key={m.id} m={m}/>)}</div>:<p className="empty">No encontramos nada con ese filtro.</p>}</section>
  </div>
}
