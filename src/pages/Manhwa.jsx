import {useEffect,useState} from 'react'
import {Link,useParams} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import {Cover,STATUS} from './Home'
import {chLabel,chCount,chUpTo} from '../lib/labels'

export default function Manhwa(){
  const {slug}=useParams(); const [m,setM]=useState(),[groups,setG]=useState([]),[chs,setC]=useState([]),[miss,setMiss]=useState(false)
  useEffect(()=>{(async()=>{
    const {data}=await supabase.from('manhwas').select('*').eq('slug',slug).maybeSingle()
    if(!data) return setMiss(true)
    setM(data)
    const g=await supabase.from('chapter_groups').select('*').eq('manhwa_id',data.id).order('sort_order')
    const c=await supabase.from('chapters').select('id,number,number_end,title,kind,group_id,page_count').eq('manhwa_id',data.id).eq('published',true).order('number')
    setG(g.data||[]);setC(c.data||[])})()},[slug])
  if(miss) return <p className="empty">Este manhwa no existe. <Link to="/">Volver al inicio</Link></p>
  if(!m) return <p className="empty">Cargando…</p>
  const list=cs=><ul className="chs">{cs.map(c=><li key={c.id}><Link to={`/read/${c.id}`}>{chLabel(c)}</Link></li>)}</ul>
  const extras=chs.filter(c=>c.kind==='extra'),main=chs.filter(c=>c.kind!=='extra')
  const loose=main.filter(c=>!groups.some(g=>g.id===c.group_id))
  return <article className="detail">
    <div className="cov big"><Cover m={m}/></div>
    <div><h1>{m.title}</h1>{m.alt_title&&<p className="alt">{m.alt_title}</p>}
      <dl><dt>Autor</dt><dd>{m.author||'—'}</dd><dt>Artista</dt><dd>{m.artist||'—'}</dd><dt>Estado</dt><dd>{STATUS[m.status]}</dd>
        <dt>Publicado</dt><dd>{m.published_on?new Date(m.published_on+'T00:00').toLocaleDateString('es-PE'):'—'}</dd><dt>Capítulos</dt><dd>{chUpTo(main)}</dd>{extras.length>0&&<><dt>Extras</dt><dd>{chUpTo(extras)}</dd></>}</dl>
      <p className="tags">{m.genres?.map(g=><span key={g}>{g}</span>)}</p>
      <p className="syn">{m.synopsis}</p>
      {(main[0]||chs[0])&&<Link className="btn" to={`/read/${(main[0]||chs[0]).id}`}>Empezar a leer</Link>}</div>
    <section className="wide"><h2>Capítulos</h2>
      {chs.length===0&&<p className="muted">Todavía no hay capítulos.</p>}
      {groups.map(g=>{const cs=main.filter(c=>c.group_id===g.id);return cs.length?<details key={g.id} open={groups.length===1}><summary>{g.name} <small>{cs.reduce((s,c)=>s+chCount(c),0)}</small></summary>{list(cs)}</details>:null})}
      {extras.length>0&&<details><summary>Extras <small>{chUpTo(extras)}</small></summary>{list(extras)}</details>}
      {loose.length>0&&<details open><summary>{groups.length?'Otros capítulos':'Todos los capítulos'} <small>{loose.reduce((s,c)=>s+chCount(c),0)}</small></summary>{list(loose)}</details>}</section>
  </article>
}
