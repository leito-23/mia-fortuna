import {useCallback,useEffect,useRef,useState} from 'react'
import {Link,useNavigate,useParams} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import {storage} from '../lib/storage'
import {pdfjs} from '../lib/pdf'
import {chLabel} from '../lib/labels'

// Una página del PDF. Solo se dibuja cuando está cerca de la pantalla y se libera al alejarse (ahorra memoria en celulares).
function Pg({pdf,num,width,ratio,reg}){
  const box=useRef(),cv=useRef(),[vis,setVis]=useState(false),[h,setH]=useState(null)
  useEffect(()=>{reg(num,box.current)
    const o=new IntersectionObserver(([e])=>setVis(e.isIntersecting),{rootMargin:'1500px 0px'})
    o.observe(box.current);return()=>o.disconnect()},[])
  useEffect(()=>{const c=cv.current
    if(!vis){c.width=1;c.height=1;return}
    let off=false,task
    ;(async()=>{try{
      const p=await pdf.getPage(num);if(off)return
      const b=p.getViewport({scale:1}),s=width/b.width
      let sc=s*Math.min(window.devicePixelRatio||1,2);const area=b.width*b.height*sc*sc;if(area>12e6)sc*=Math.sqrt(12e6/area)
      const vp=p.getViewport({scale:sc})
      c.width=vp.width;c.height=vp.height;setH(b.height*s)
      task=p.render({canvasContext:c.getContext('2d'),viewport:vp});await task.promise
    }catch{}})()
    return()=>{off=true;task?.cancel()}},[vis,width,pdf,num])
  return <div ref={box} style={{width,height:h||width*ratio,margin:'0 auto',background:'#2a1d20'}}>
    <canvas ref={cv} style={{width:'100%',height:'100%',display:'block'}}/></div>
}

export default function Reader(){
  const {id}=useParams(); const nav=useNavigate()
  const [ch,setCh]=useState(),[sib,setSib]=useState([]),[pdf,setPdf]=useState(),[ratio,setRatio]=useState(1.5)
  const [zoom,setZoom]=useState(1),[page,setPage]=useState(1),[w,setW]=useState(0),[err,setErr]=useState('')
  const box=useRef(),wrap=useRef(),pages=useRef({}),tick=useRef(0)
  const reg=useCallback((n,el)=>{pages.current[n]=el},[])

  useEffect(()=>{let doc;setPdf();setPage(1);setErr('');setCh();pages.current={}
    if(box.current)box.current.scrollTop=0
    ;(async()=>{
      try{
        const {data:c,error}=await supabase.from('chapters').select('*,manhwas(slug,title)').eq('id',id).single()
        if(error||!c) throw new Error('Capítulo no disponible')
        setCh(c)
        const s=await supabase.from('chapters').select('id,number').eq('manhwa_id',c.manhwa_id).eq('kind',c.kind||'main').eq('published',true).order('number')
        setSib(s.data||[])
        doc=await pdfjs.getDocument({url:storage.url('chapters',c.pdf_path,c.updated_at),rangeChunkSize:262144,disableAutoFetch:true}).promise
        const b=(await doc.getPage(1)).getViewport({scale:1});setRatio(b.height/b.width)
        setPdf(doc)
      }catch(e){setErr(e.message||'No se pudo abrir el PDF')}})()
    return()=>{doc?.destroy()}},[id])

  useEffect(()=>{const f=()=>setW(Math.min(box.current.clientWidth-8,900));f();addEventListener('resize',f);return()=>removeEventListener('resize',f)},[])

  const n=pdf?.numPages||0,width=Math.round(w*zoom)
  const onScroll=()=>{cancelAnimationFrame(tick.current);tick.current=requestAnimationFrame(()=>{
    const y=box.current.scrollTop+box.current.clientHeight*.35;let cur=1
    for(let i=1;i<=n;i++){const el=pages.current[i];if(el&&el.offsetTop<=y)cur=i;else break}
    setPage(cur)})}
  const idx=sib.findIndex(s=>s.id===id),prev=sib[idx-1],next=sib[idx+1]
  const canFull=document.fullscreenEnabled
  const full=()=>document.fullscreenElement?document.exitFullscreen():wrap.current.requestFullscreen?.()

  return <div className="reader" ref={wrap}>
    <div className="rbar">
      {ch?<Link to={`/manhwa/${ch.manhwas.slug}`}>‹ {ch.manhwas.title} · {chLabel(ch)}</Link>:<Link to="/">‹ Inicio</Link>}
      <button onClick={()=>setZoom(z=>Math.max(.5,+(z-.25).toFixed(2)))} aria-label="Alejar">−</button>
      <button onClick={()=>setZoom(z=>Math.min(2,+(z+.25).toFixed(2)))} aria-label="Acercar">+</button>
      {canFull&&<button onClick={full} aria-label="Pantalla completa">⛶</button>}</div>
    <div className="rview" ref={box} onScroll={onScroll} style={{position:'relative'}}>
      {err?<p className="empty">{err}</p>:!pdf?<p className="empty">Abriendo capítulo…</p>:null}
      {pdf&&w>0&&<div style={{width:Math.max(width,0),margin:'0 auto'}}>
        {Array.from({length:n},(_,i)=><Pg key={id+':'+i} pdf={pdf} num={i+1} width={width} ratio={ratio} reg={reg}/>)}
        <div style={{padding:'2rem 1rem 4rem'}}>{next
          ?<button onClick={()=>nav(`/read/${next.id}`)}>Siguiente capítulo ›</button>
          :<p className="empty">Fin por ahora. {ch&&<Link to={`/manhwa/${ch.manhwas.slug}`}>Volver a la ficha</Link>}</p>}</div></div>}
    </div>
    <div className="rnav" style={{gridTemplateColumns:'1fr 1.4fr 1fr'}}>
      <button disabled={!prev} onClick={()=>nav(`/read/${prev.id}`)} aria-label="Capítulo anterior">⏮</button>
      <span>{n?`${page} / ${n}`:'…'}</span>
      <button disabled={!next} onClick={()=>nav(`/read/${next.id}`)} aria-label="Capítulo siguiente">⏭</button></div>
  </div>
}
