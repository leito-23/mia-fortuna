import * as pdfjs from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
pdfjs.GlobalWorkerOptions.workerSrc=workerSrc
export {pdfjs}
export async function pageCount(file){
  const d=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise
  const n=d.numPages; d.destroy(); return n
}
