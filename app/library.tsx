'use client'
import {useState} from 'react'
import {books,groups,lengths} from './books'
const plain=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const short=(b:number)=>books[b].split(' • ').at(-1)!
const pages=(b:number)=>lengths[b]===1?'1 página':lengths[b]+' páginas'
const find=(query:string)=>groups.map(g=>({...g,items:g.items.filter(b=>plain(books[b]+' '+g.title).includes(plain(query.trim())))})).filter(g=>g.items.length)

/** Índice dos manuais. Sem open, serve só de apresentação do conteúdo. */
export function Index({open,found=groups}:{open?:(b:number)=>void,found?:typeof groups}){
 return <>{found.map(g=><section className="group" key={g.title}><h3>{g.title}</h3><ul className="index">{g.items.map(b=><li key={b}>
  {open?<button onClick={()=>open(b)}><b>{short(b)}</b><span>{pages(b)}</span></button>:<div><b>{short(b)}</b><span>{pages(b)}</span></div>}
 </li>)}</ul></section>)}</>
}

export default function Library({open}:{open:(b:number)=>void}){
 const [query,search]=useState(''),found=find(query)
 return <section className="block">
  <div className="head"><h2>Biblioteca técnica</h2><input type="search" aria-label="Buscar manual" placeholder="Ex.: CFW500" value={query} onChange={e=>search(e.target.value)}/></div>
  <p className="lead">Seu e-mail e o horário de cada consulta ficam registrados.</p>
  {found.length?<div className="library"><Index open={open} found={found}/></div>
  :<div className="empty"><p>Nenhum manual com “{query}”.</p><button onClick={()=>search('')}>Limpar busca</button></div>}
 </section>
}
