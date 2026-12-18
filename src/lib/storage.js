// Capa de almacenamiento: para cambiar de proveedor (R2, B2...) solo hay que reescribir este objeto.
import {supabase} from './supabase'
export const MAX_PDF=50*1024*1024
// Si VITE_FILES_URL existe, los PDF van a Backblaze B2 (vía Worker). Las portadas siguen en Supabase.
export const FILES=(import.meta.env.VITE_FILES_URL||'').replace(/\/+$/,'')
const external=bucket=>Boolean(FILES)&&bucket==='chapters'
async function worker(method,path,body){
  const {data}=await supabase.auth.getSession()
  const r=await fetch(`${FILES}/${path}`,{method,body,headers:{Authorization:`Bearer ${data.session?.access_token}`}})
  if(!r.ok) throw new Error(await r.text())
}
export const storage={
  async upload(bucket,path,file){
    if(external(bucket)) return worker('PUT',path,file)
    const {error}=await supabase.storage.from(bucket).upload(path,file,{upsert:true,contentType:file.type})
    if(error) throw error
  },
  url(bucket,path,v){
    if(!path) return null
    if(external(bucket)) return v?`${FILES}/${path}?v=${encodeURIComponent(v)}`:`${FILES}/${path}`
    const u=supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
    return v?`${u}?v=${encodeURIComponent(v)}`:u
  },
  async remove(bucket,paths){
    if(external(bucket)){for(const p of paths) await worker('DELETE',p);return}
    const {error}=await supabase.storage.from(bucket).remove(paths)
    if(error) throw error
  }
}
export async function validatePdf(f){
  if(!/\.pdf$/i.test(f.name)) return 'No es .pdf'
  if(f.type!=='application/pdf') return 'Tipo de archivo inválido'
  if(f.size>MAX_PDF) return 'Supera 50 MB'
  if(await f.slice(0,5).text()!=='%PDF-') return 'El contenido no es un PDF'
  return null
}
