import React, { useEffect, useRef, useState } from "react";
import { QuizPanel } from "./Auth";
import { assignment, studentSubjects } from "./curriculum";

import { chapters, lessons, nextLesson } from "./path";
import "./path.css";
const subjectIcons = {"math":"mathematiques","arabic":"arabe","french":"francais","science":"sciences","amazigh":"amazighe","islamic":"education-islamique","arts":"arts","sport":"sport"};

// Only mask the light backdrop connected to the outer edge of the illustration.
function drawIcon(event) {
 const img=event.currentTarget, canvas=img.previousElementSibling;
 const ctx=canvas.getContext("2d"), w=canvas.width;
 ctx.drawImage(img,0,0,w,w);
 const pixels=ctx.getImageData(0,0,w,w), d=pixels.data, stack=[];
 const visit=i=>{
  const j=i*4;
  if(d[j+3] && d[j]+d[j+1]+d[j+2]>510 && Math.min(d[j],d[j+1],d[j+2])>118){
   d[j+3]=0;stack.push(i);
  }
 };
 for(let i=0;i<w;i++){visit(i);visit(w*(w-1)+i);visit(i*w);visit(i*w+w-1)}
 while(stack.length){
  const i=stack.pop();
  if(i%w)visit(i-1);
  if(i%w<w-1)visit(i+1);
  if(i>=w)visit(i-w);
  if(i<w*(w-1))visit(i+w);
 }
 ctx.putImageData(pixels,0,0);
}
function CourseArt({subject}){
 const name=subjectIcons[subject.id];
 return <svg viewBox="0 0 360 180" aria-hidden="true" focusable="false">
 <rect width="360" height="180" fill={subject.color}/>
 {subject.id.startsWith("extra")||subject.id==="social"?<g transform="translate(180 90) rotate(-7)"><rect x="-55" y="-65" width="110" height="130" rx="12" fill="#fff9db" stroke="#292634" strokeWidth="3"/><text textAnchor="middle" y="16" fontSize="48" fill="#6541bf">{subject.name.slice(0,2).toUpperCase()}</text></g>:name?<foreignObject x="90" y="0" width="180" height="180">
 <canvas width="288" height="288" style={{display:"block",width:180,height:180}}/><img hidden alt="" src={"/illustrations/matieres/"+name+".webp"} onLoad={drawIcon}/>
 </foreignObject>:<g stroke="#29223f" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
 <path fill="#ff937e" d="M180 110C166 101 119 70 139 45Q156 25 180 49Q205 25 221 45C241 70 194 101 180 110Z"/>
 <path fill="#df655f" stroke="none" d="M145 76Q185 110 224 57Q229 74 180 108Z"/>
 <path d="M145 58q1-13 14-13" fill="none" stroke="white" strokeWidth="5"/>
 {[1,-1].map(k=><g key={k} transform={"translate(180 0) scale("+k+" 1)"}>
 <path fill="#ffd5aa" d="M-54 139Q-68 121-69 108L-70 74Q-65 64-59 75L-53 102Q-51 90-43 95L-16 116Q-7 124-9 147Z"/>
 <path fill="none" d="M-53 102l20 20"/>
 <path fill="#8f72d9" d="M-58 133l50 7-2 20-51-7Z"/>
 <path stroke="#d8c6ff" d="M-55 139l41 6"/><circle fill="#ffde6b" cx="-20" cy="151" r="3"/>
 </g>)}
 <path fill="#ffde61" d="M120 29l3 9 8 3-8 3-3 9-3-9-8-3 8-3ZM233 19l3 7 7 3-7 3-3 8-3-8-7-3 7-3Z"/>
 <circle cx="101" cy="88" r="3" fill="#a985e9"/><circle cx="259" cy="60" r="3" fill="#a985e9"/>
 </g>}</svg>
}
function Step({state,open,onClick,children}) {
  const label = {done:"Terminé",current:"En cours",locked:"À suivre"}[state];
  return <button className={"path-step "+state} disabled={state==="locked"} aria-expanded={open} onClick={onClick}>
    <span className="path-circle" aria-hidden="true">{state==="done"?"✓":""}</span>
    <strong>{children}</strong><small>{label}</small>
  </button>;
}
function CourseWindow({subject,profile,onComplete,onBack}) {
  const [expanded,setExpanded]=useState(null), [lessonId,setLesson]=useState(null);
  const done=profile.courseTracking?.[subject.id]?.completedLessons || [];
  const current=nextLesson(done);
  return <div className="course-detail"><button className="text-link course-back" onClick={onBack}>← Retour à mes cours</button>
    <h1>{subject.name}</h1><p>Parcours de découverte · Supports et exercices d’exemple</p>
    <CourseProgress subject={subject} profile={profile}/>
    {chapters.map((chapter,i)=>{
      const active=chapter.lessons.includes(current);
      const state=active?"current":chapter.lessons.every(l=>done.includes(l.id))?"done":"locked";
      const open=expanded===i && state!=="locked";
      return <section key={chapter.title}><Step state={state} open={open} onClick={()=>{setExpanded(open?null:i);setLesson(null);}}>Chapitre {i+1} · {chapter.title}</Step>
      {open && <div className="path-lessons">{chapter.lessons.map((l,j)=>{
        const status=done.includes(l.id)?"done":l===current?"current":"locked";
        const show=lessonId===l.id && status!=="locked";
        return <div key={l.id}><Step state={status} open={show} onClick={()=>setLesson(show?null:l.id)}>Cours {j+1} · {l.title}</Step>
          {show && <div className="path-content"><a href={"/supports/"+l.id+".pdf"} target="_blank" rel="noreferrer">Ouvrir le support PDF ↗</a><h3>Exercice</h3><p>{l.exercise}</p>
          {status==="current" && <button className="btn primary" onClick={()=>onComplete(subject.id,l.id)}>Marquer comme terminé</button>}</div>}</div>;
      })}</div>}</section>;
    })}</div>;
}

export function Courses({ profile, selectedId, onSelect, onComplete }) {
  const [filter, setFilter] = useState("all");
  const selected = studentSubjects.find(subject => subject.id === selectedId);
  const returnTo = useRef(null);
  const shown = studentSubjects.filter(subject => filter === "all" || subject.id === filter);
  if (selected) return <section id="courses"><CourseWindow key={selected.id} subject={selected} profile={profile} onComplete={onComplete} onBack={() => { onSelect(null); requestAnimationFrame(() => document.getElementById(returnTo.current)?.focus()); }} /></section>;
  return <section id="courses" className="courses-page">
    <div className="semester-hero"><div><p className="eyebrow">MON ÉCOLE, À MON RYTHME</p><h1>Mes cours.<br /><span>Tout un monde à découvrir.</span></h1><p>Ton programme du semestre, préparé par ton professeur.<br />Un endroit pour retrouver chaque cours, tranquillement.</p><div className="semester-badges"><span>{assignment.level}</span><span>Semestre {assignment.semester}</span></div></div><div className="semester-note"><span className="note-pin" aria-hidden="true">✳</span><span className="eyebrow">MON CARNET DE CLASSE</span><h2>Le début d’une<br />belle aventure.</h2><p>Retrouve tes chapitres et tes exercices.</p><div><b>{lessons.length * studentSubjects.length}</b> cours de découverte · {studentSubjects.length} matières</div></div></div>
    <div className="course-toolbar"><div><span className="eyebrow">LES MATIÈRES DE TON SEMESTRE</span><h2>On ouvre quel cahier ?</h2></div></div>
    <div className="subject-filters" aria-label="Filtrer les matières"><button className={`chip ${filter === "all" ? "selected" : ""}`} aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Toutes les matières</button>{studentSubjects.map(subject => <button key={subject.id} className={`chip ${filter === subject.id ? "selected" : ""}`} aria-pressed={filter === subject.id} onClick={() => setFilter(subject.id)}>{subject.name}</button>)}</div>
    <p className="course-count" role="status">{shown.length} espace{shown.length > 1 ? "s" : ""} de matière</p>
    <div className="course-grid">{shown.map(subject => <article className="course-card" key={subject.id}><div className="window-bar"><span className="window-dots" aria-hidden="true">● ● ●</span><span>SEMESTRE {assignment.semester}</span><span aria-hidden="true">↗</span></div><div className="course-thumbnail" style={{background:subject.color}}><CourseArt subject={subject} /><span className="course-coming">Découverte</span></div><div className="course-card-body"><h3>{subject.name}</h3><p>Ouvre les chapitres pour retrouver les supports et les exercices.</p><CourseProgress subject={subject} profile={profile} /><div className="resource-labels"><span>▤ PDF</span><span>✎ Exercices</span></div><button id={`open-${subject.id}`} aria-label={`Ouvrir l’espace ${subject.name}`} onClick={() => { returnTo.current = `open-${subject.id}`; onSelect(subject.id); window.scrollTo({ top: 0, behavior: "instant" }); }}>Ouvrir l’espace <span aria-hidden="true">↗</span></button></div></article>)}</div>
    <QuizPanel /><p className="course-footnote">♡ Ces espaces sont prêts à accueillir tes cours. Ton niveau et ton programme sont attribués par l’équipe pédagogique.</p>
    
  </section>;
}

// La consultation seule ne valide pas une ressource pédagogique.
export function CourseProgress({ subject, profile }) {
  const available = lessons;
  const completed = profile.courseTracking?.[subject.id]?.completedLessons || [];
  const done = available.filter(l => completed.includes(l.id)).length;
  const percent = available.length ? Math.round(done / available.length * 100) : 0;
  return <div className="course-progress"><div className="course-progress-label"><span>Ma progression</span><strong>{percent} %</strong></div><div className="progress" role="progressbar" aria-label={"Progression : " + subject.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ width: percent + "%" }} /></div><small>{available.length ? done + " / " + available.length + " cours terminés" : "En attente du contenu du professeur"}</small></div>;
}
