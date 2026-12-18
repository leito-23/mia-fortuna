import {useCallback,useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase,configured} from '../lib/supabase'
import {storage,validatePdf,FILES} from '../lib/storage'
import {pageCount} from '../lib/pdf'
import {chLabel} from '../lib/labels'

const FREE_STORAGE=FILES?10*1024**3:1e9 // 10 GB en Backblaze B2, 1 GB en Supabase
const fmt=b=>b>=1e9?(b/1e9).toFixed(2)+' GB':(b/1e6).toFixed(1)+' MB'
const slugify=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')

export default function Admin(){
  const [st,setSt]=useState('load'),[tab,setTab]=useState('dash'),[err,setErr]=useState('')
  const check=async s=>{
    if(!s) return setSt('out')
    const {data}=await supabase.from('admins').select('user_id').eq('user_id',s.user.id).maybeSingle()
    setSt(data?'ok':'denied')}
  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>check(data.session))
    const {data:sub}=supabase.auth.onAuthStateChange((_,s)=>check(s))
    return()=>sub.subscription.unsubscribe()},[])
  if(!configured) return <p className="empty">Falta configurar Supabase (.env).</p>
  if(st==='load') return <p className="empty">Cargando…</p>
  if(st!=='ok') return <div className="login"><h1>Mia Fortuna <i>♥</i></h1>
    {st==='denied'?<><p>Esta cuenta no tiene permisos de administración.</p><button onClick={()=>supabase.auth.signOut()}>Salir</button></>:
    <form onSubmit={async e=>{e.preventDefault();const {error}=await supabase.auth.signInWithPassword({email:e.target.email.value,password:e.target.password.value});setErr(error?'Correo o contraseña incorrectos':'')}}>
      <input name="email" type="email" placeholder="Correo" required autoComplete="username"/>
      <input name="password" type="password" placeholder="Contraseña" required autoComplete="current-password"/>
      <button>Entrar</button>{err&&<p className="err">{err}</p>}</form>}
    <Link to="/">Volver a la web</Link></div>
  return <div className="admin"><header><b>Mia Fortuna · Panel</b>
    {[['dash','Resumen'],['man','Manhwas'],['cap','Capítulos']].map(([k,v])=><button key={k} className={tab===k?'on':''} onClick={()=>setTab(k)}>{v}</button>)}
    <span/><Link to="/">Ver web</Link><button onClick={()=>supabase.auth.signOut()}>Salir</button></header>
    {tab==='dash'?<Dash/>:tab==='man'?<Manhwas/>:<Chapters/>}</div>
}

function Dash(){
  const [d,setD]=useState()
  useEffect(()=>{(async()=>{
    const m=await supabase.from('manhwas').select('id',{count:'exact',head:true})
    const c=await supabase.from('chapters').select('file_size,created_at')
    const l=await supabase.storage.from('chapters').list('',{limit:1})
    const rows=c.data||[],week=Date.now()-7*864e5
    setD({m:m.count||0,ch:rows.length,used:rows.reduce((a,r)=>a+(r.file_size||0),0),recent:rows.filter(r=>new Date(r.created_at)>week).length,db:!m.error&&!c.error,store:!l.error})})()},[])
  if(!d) return <p className="empty">Calculando…</p>
  const pct=Math.min(100,d.used/FREE_STORAGE*100)
  return <section><div className="stats">
    <div><b>{d.m}</b>manhwas</div><div><b>{d.ch}</b>capítulos</div><div><b>{d.ch}</b>archivos PDF</div><div><b>{d.recent}</b>subidos en 7 días</div></div>
    <h3>Almacenamiento de PDF</h3>
    <div className="meter"><i style={{width:pct+'%'}} className={pct>=80?'hot':''}/></div>
    <p>{fmt(d.used)} usados de {fmt(FREE_STORAGE)} (límite gratuito de {FILES?'Backblaze B2':'Supabase'}). Disponible: {fmt(Math.max(0,FREE_STORAGE-d.used))}.</p>
    {pct>=80&&<p className="alert">Te acercas al límite gratuito de almacenamiento. Comprime PDF o migra a otro proveedor.</p>}
    <p className="muted">La transferencia no se puede medir desde la web: revísala en el panel de {FILES?'Backblaze':'Supabase'}. Conviene hacerlo cada semana.</p>
    <h3>Servicios</h3><p>Base de datos: {d.db?'✓ responde':'✗ falla'} · Almacenamiento: {d.store?'✓ responde':'✗ falla'}</p></section>
}

const EMPTY={title:'',alt_title:'',synopsis:'',author:'',artist:'',genres:'',status:'ongoing',published_on:'',featured:false}
function Manhwas(){
  const [list,setList]=useState([]),[f,setF]=useState(EMPTY),[id,setId]=useState(null),[cover,setCover]=useState(),[msg,setMsg]=useState('')
  const load=useCallback(async()=>{const {data}=await supabase.from('manhwas').select('*').order('created_at',{ascending:false});setList(data||[])},[])
  useEffect(()=>{load()},[])
  const edit=m=>{setId(m.id);setF({...EMPTY,...m,genres:(m.genres||[]).join(', '),published_on:m.published_on||'',alt_title:m.alt_title||'',synopsis:m.synopsis||'',author:m.author||'',artist:m.artist||''});setCover();scrollTo(0,0)}
  async function save(e){e.preventDefault();setMsg('Guardando…')
    try{
      const row={title:f.title,alt_title:f.alt_title||null,synopsis:f.synopsis,author:f.author,artist:f.artist,status:f.status,featured:f.featured,
        published_on:f.published_on||null,genres:f.genres.split(',').map(s=>s.trim()).filter(Boolean)}
      let mid=id
      if(id){const {error}=await supabase.from('manhwas').update(row).eq('id',id);if(error)throw error}
      else{const {data,error}=await supabase.from('manhwas').insert({...row,slug:slugify(f.title)+'-'+Math.random().toString(36).slice(2,6)}).select().single();if(error)throw error;mid=data.id}
      if(cover){
        if(!['image/jpeg','image/png','image/webp'].includes(cover.type)||cover.size>5242880) throw new Error('Portada: usa JPG, PNG o WebP de hasta 5 MB')
        const old=list.find(m=>m.id===mid)?.cover_path
        const path=`${mid}/${Date.now()}.${cover.type.split('/')[1]}`
        await storage.upload('covers',path,cover)
        await supabase.from('manhwas').update({cover_path:path}).eq('id',mid)
        if(old) await storage.remove('covers',[old]).catch(()=>{})}
      setMsg('Guardado');setF(EMPTY);setId(null);setCover();load()
    }catch(x){setMsg(x.message)}}
  async function del(m){
    if(!confirm(`¿Eliminar "${m.title}" con todos sus capítulos? No se puede deshacer.`))return
    const {data}=await supabase.from('chapters').select('pdf_path').eq('manhwa_id',m.id)
    if(data?.length) await storage.remove('chapters',data.map(c=>c.pdf_path))
    if(m.cover_path) await storage.remove('covers',[m.cover_path])
    await supabase.from('manhwas').delete().eq('id',m.id);load()}
  const set=k=>e=>setF({...f,[k]:e.target.type==='checkbox'?e.target.checked:e.target.value})
  return <section><h2>{id?'Editar manhwa':'Nuevo manhwa'}</h2>
    <form className="fm" onSubmit={save}>
      <input placeholder="Título" value={f.title} onChange={set('title')} required/>
      <input placeholder="Título alternativo" value={f.alt_title} onChange={set('alt_title')}/>
      <input placeholder="Autor" value={f.author} onChange={set('author')}/><input placeholder="Artista" value={f.artist} onChange={set('artist')}/>
      <input placeholder="Géneros separados por coma" value={f.genres} onChange={set('genres')}/>
      <select value={f.status} onChange={set('status')}><option value="ongoing">En emisión</option><option value="finished">Finalizado</option><option value="paused">Pausado</option></select>
      <label>Fecha de publicación <input type="date" value={f.published_on} onChange={set('published_on')}/></label>
      <label className="chk"><input type="checkbox" checked={f.featured} onChange={set('featured')}/> Destacado en inicio</label>
      <textarea rows="4" placeholder="Sinopsis" value={f.synopsis} onChange={set('synopsis')}/>
      <label>Portada (JPG, PNG o WebP, máx. 5 MB) <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setCover(e.target.files[0])}/></label>
      <div><button>{id?'Guardar cambios':'Crear manhwa'}</button>{id&&<button type="button" onClick={()=>{setId(null);setF(EMPTY)}}>Cancelar</button>} <span>{msg}</span></div></form>
    <h2>Tus manhwas</h2><ul className="rows">{list.map(m=><li key={m.id}><span>{m.title}</span><button onClick={()=>edit(m)}>Editar</button><button className="danger" onClick={()=>del(m)}>Eliminar</button></li>)}</ul></section>
}

function Chapters(){
  const [ms,setMs]=useState([]),[mid,setMid]=useState(''),[groups,setG]=useState([]),[chs,setC]=useState([]),[q,setQ]=useState([]),[gsel,setGsel]=useState(''),[log,setLog]=useState([]),[busy,setBusy]=useState(false)
  useEffect(()=>{supabase.from('manhwas').select('id,title').order('title').then(({data})=>{setMs(data||[]);if(data?.[0])setMid(data[0].id)})},[])
  const load=useCallback(async()=>{if(!mid)return
    const g=await supabase.from('chapter_groups').select('*').eq('manhwa_id',mid).order('sort_order')
    const c=await supabase.from('chapters').select('*').eq('manhwa_id',mid).order('number')
    setG(g.data||[]);setC(c.data||[])},[mid])
  useEffect(()=>{load()},[load])
  async function pick(e){setQ(await Promise.all([...e.target.files].map(async f=>{
    const base=f.name.replace(/\.pdf$/i,'')
    const r=base.match(/(\d+(?:\.\d+)?)\s*(?:-|–|_|al?|to)\s*(\d+(?:\.\d+)?)/i)
    const n=r?null:base.match(/(\d+(?:\.\d+)?)(?!.*\d)/)
    return {f,number:r?r[1]:n?n[1]:'',end:r?r[2]:'',kind:/extra|especial|side|ova/i.test(f.name)?'extra':'main',title:'',err:await validatePdf(f)}})))}
  async function uploadAll(){setBusy(true);const out=[]
    for(const it of q){
      if(it.err||it.number===''){out.push(`${it.f.name}: omitido (${it.err||'falta número'})`);continue}
      const id=crypto.randomUUID(),path=`${mid}/${id}.pdf`
      try{const pages=await pageCount(it.f);await storage.upload('chapters',path,it.f)
        const {error}=await supabase.from('chapters').insert({id,manhwa_id:mid,group_id:gsel||null,number:Number(it.number),number_end:it.end&&Number(it.end)>Number(it.number)?Number(it.end):null,kind:it.kind,title:it.title||(it.end&&Number(it.end)>Number(it.number)?`${it.kind==='extra'?'Extras':'Capítulos'} ${it.number}-${it.end}`:null),pdf_path:path,file_size:it.f.size,page_count:pages})
        if(error){await storage.remove('chapters',[path]).catch(()=>{});throw error}
        out.push(`${it.kind==='extra'?'Extra':'Capítulo'} ${it.number}${it.end?`-${it.end}`:''}: subido`)}catch(e){out.push(`${it.kind==='extra'?'Extra':'Capítulo'} ${it.number}: ${e.code==='23505'?'ese número ya existe en este tipo':e.message}`)}
      setLog([...out])}
    setQ([]);setBusy(false);setLog(out);load()}
  async function replace(c,f){if(!f)return;const err=await validatePdf(f);if(err)return alert(err)
    await storage.upload('chapters',c.pdf_path,f)
    await supabase.from('chapters').update({file_size:f.size,page_count:await pageCount(f),updated_at:new Date().toISOString()}).eq('id',c.id);load()}
  async function remove(c){if(!confirm(`¿Eliminar ${chLabel(c)}?`))return
    await storage.remove('chapters',[c.pdf_path]);await supabase.from('chapters').delete().eq('id',c.id);load()}
  const upd=(id,patch)=>supabase.from('chapters').update(patch).eq('id',id).then(({error})=>{if(error)alert(error.code==='23505'?'Ese número ya existe en este tipo':error.message);load()})
  const editNum=(c,k,v)=>{const val=v===''?null:Number(v);if(k==='number'&&val===null)return load()
    if(val===(k==='number'?Number(c.number):c[k]==null?null:Number(c[k])))return
    upd(c.id,{[k]:val})}
  async function addGroup(){const name=prompt('Nombre del grupo (por ejemplo, Capítulos 1-10):');if(name)await supabase.from('chapter_groups').insert({manhwa_id:mid,name,sort_order:groups.length});load()}
  async function renameGroup(g){const name=prompt('Nuevo nombre:',g.name);if(name)await supabase.from('chapter_groups').update({name}).eq('id',g.id);load()}
  async function delGroup(g){if(confirm(`¿Eliminar el grupo "${g.name}"? Sus capítulos se conservan sin grupo.`)){await supabase.from('chapter_groups').delete().eq('id',g.id);load()}}
  if(!ms.length) return <p className="empty">Primero crea un manhwa.</p>
  return <section><select value={mid} onChange={e=>setMid(e.target.value)}>{ms.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select>
    <h2>Grupos</h2><ul className="rows">{groups.map(g=><li key={g.id}><span>{g.name} <small>({chs.filter(c=>c.group_id===g.id).length})</small></span><button onClick={()=>renameGroup(g)}>Renombrar</button><button className="danger" onClick={()=>delGroup(g)}>Eliminar</button></li>)}</ul>
    <button onClick={addGroup}>+ Nuevo grupo</button>
    <h2>Subir PDF</h2><p className="muted">Puedes subir un capítulo o un intervalo (por ejemplo 01-10). El número se toma del nombre del archivo y puedes corregirlo. Máx. 50 MB por PDF.</p>
    <input type="file" accept="application/pdf" multiple onChange={pick}/>
    {q.length>0&&<><select value={gsel} onChange={e=>setGsel(e.target.value)}><option value="">Sin grupo</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
      <table><thead><tr><th>Archivo</th><th>Tipo</th><th>Desde cap.</th><th>Hasta cap. (si es intervalo)</th><th>Título (opcional)</th></tr></thead><tbody>{q.map((it,i)=><tr key={i}><td>{it.f.name}{it.err&&<b className="err"> · {it.err}</b>}</td>
        <td><select value={it.kind} onChange={e=>setQ(q.map((x,j)=>j===i?{...x,kind:e.target.value}:x))}><option value="main">Capítulo</option><option value="extra">Extra</option></select></td>
        <td><input type="number" step="any" value={it.number} onChange={e=>setQ(q.map((x,j)=>j===i?{...x,number:e.target.value}:x))}/></td>
        <td><input type="number" step="any" value={it.end} onChange={e=>setQ(q.map((x,j)=>j===i?{...x,end:e.target.value}:x))}/></td>
        <td><input value={it.title} onChange={e=>setQ(q.map((x,j)=>j===i?{...x,title:e.target.value}:x))}/></td></tr>)}</tbody></table>
      <button disabled={busy} onClick={uploadAll}>{busy?'Subiendo…':`Subir ${q.length} archivo(s)`}</button></>}
    {log.map((l,i)=><p key={i} className="muted">{l}</p>)}
    <h2>Capítulos</h2><table><thead><tr><th>Tipo</th><th>Desde</th><th>Hasta</th><th>Título</th><th>Grupo</th><th>Págs.</th><th>Tamaño</th><th>Visible</th><th/></tr></thead><tbody>{chs.map(c=><tr key={c.id}>
      <td><select value={c.kind||'main'} onChange={e=>upd(c.id,{kind:e.target.value})}><option value="main">Capítulo</option><option value="extra">Extra</option></select></td><td><input className="mini" type="number" step="any" defaultValue={c.number} onBlur={e=>editNum(c,'number',e.target.value)}/></td>
      <td><input className="mini" type="number" step="any" defaultValue={c.number_end??''} placeholder="—" onBlur={e=>editNum(c,'number_end',e.target.value)}/></td>
      <td><input defaultValue={c.title||''} placeholder="(sin título)" onBlur={e=>{if((e.target.value||null)!==(c.title||null))upd(c.id,{title:e.target.value.trim()||null})}}/></td>
      <td><select value={c.group_id||''} onChange={e=>upd(c.id,{group_id:e.target.value||null})}><option value="">Sin grupo</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></td>
      <td>{c.page_count}</td><td>{fmt(c.file_size)}</td>
      <td><input type="checkbox" checked={c.published} onChange={e=>upd(c.id,{published:e.target.checked})}/></td>
      <td><label className="btnl">Reemplazar<input hidden type="file" accept="application/pdf" onChange={e=>replace(c,e.target.files[0])}/></label><button className="danger" onClick={()=>remove(c)}>Eliminar</button></td></tr>)}</tbody></table></section>
}
