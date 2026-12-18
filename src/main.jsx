import React from 'react'
import {createRoot} from 'react-dom/client'
import {HashRouter,Routes,Route,Link,NavLink,useNavigate} from 'react-router-dom'
import Home from './pages/Home'
import Manhwa from './pages/Manhwa'
import Reader from './pages/Reader'
import Admin from './pages/Admin'
import './styles.css'

const P={home:'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',grid:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  lock:'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3',search:'M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM21 21l-4.3-4.3'}
export const I=({n})=><svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]}/></svg>
const Brand=()=><Link to="/" className="brand"><span>MIA</span><span>FORTUNA</span></Link>

function Shell({children}){
  const nav=useNavigate()
  return <div className="app">
    <aside className="side"><Brand/><div className="pillact">Manhwas BL</div>
      <nav><NavLink to="/" end><I n="home"/>Inicio</NavLink><a href="#/?cat=1"><I n="grid"/>Catálogo</a><Link to="/admin"><I n="lock"/>Acceso privado</Link></nav></aside>
    <div className="content">
      <div className="mtop"><Brand/></div>
      <form className="topbar" onSubmit={e=>{e.preventDefault();nav('/?q='+encodeURIComponent(e.target.q.value))}}>
        <label className="sb"><I n="search"/><input name="q" type="search" placeholder="Buscar manhwa" aria-label="Buscar"/></label>
        <button className="sq" aria-label="Buscar"><I n="search"/></button></form>
      {children}
      <footer>© Mia Fortuna</footer>
    </div>
    <nav className="tabs"><NavLink to="/" end><I n="home"/>Inicio</NavLink><a href="#/?cat=1"><I n="grid"/>Catálogo</a><Link to="/admin"><I n="lock"/>Privado</Link></nav>
  </div>
}
createRoot(document.getElementById('root')).render(<HashRouter><Routes>
  <Route path="/" element={<Shell><Home/></Shell>}/>
  <Route path="/manhwa/:slug" element={<Shell><Manhwa/></Shell>}/>
  <Route path="/read/:id" element={<Reader/>}/>
  <Route path="/admin" element={<Admin/>}/>
</Routes></HashRouter>)
