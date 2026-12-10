import React,{useState,useEffect} from "react";
import {api} from "./Auth";
import {assignment,studentSubjects} from "./curriculum";
import {Modal} from "./components";
import "./grades.css";
const label=id=>studentSubjects.find(s=>s.id===id)?.name||id;
const score=n=>n.toLocaleString("fr-FR",{maximumFractionDigits:2});
export function useGrades(){
 const [rows,set]=useState(null),[error,warn]=useState("");
 useEffect(()=>{let live=true;
 async function load(){try{const r=await api("grades");if(live){set(r.rows);warn("")}}catch{if(live)warn("Impossible de charger les notes.")}}
 load();const timer=setInterval(load,30000);window.addEventListener("focus",load);
 return()=>{live=false;clearInterval(timer);window.removeEventListener("focus",load)}
 },[]);
 async function mark(id){try{await api("grades/read",{id});set(items=>items.map(r=>r.id===id?{...r,seen:1}:r))}catch{warn("Lecture non enregistrée.")}}
 return {rows,error,mark};
}
export function AccountTools({name,onLogout,profile,notifications,notificationLabel,onOpenNotification,emptyMessage,role="Élève"}){
 const [show,toggle]=useState(false),[failed,fail]=useState(false);
 const {rows,error}=notifications;
 const count=rows?.filter(row=>!row.seen).length||0;
 return <div className="student-tools">
 <button className="tool-icon" aria-label={"Notifications, "+count+" non lues"} onClick={()=>toggle(true)}><svg viewBox="0 0 24 24"><path d="M4 17h16l-2-3v-4a6 6 0 0 0-12 0v4zM10 20q2 2 4 0M12 2v2"/></svg>{count>0&&<b>{count}</b>}</button>
 <button className="tool-icon" aria-label="Se déconnecter" title="Se déconnecter" onClick={()=>onLogout().catch(()=>fail(true))}><svg viewBox="0 0 24 24"><path d="M9 4H4v16h5M9 12h12m-5-5 5 5-5 5"/></svg></button>
 <button className="account" id="account" aria-label="Mon espace" onClick={profile}><span className="avatar">{name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase()}</span><span className="identity">{name}<small>{role}</small></span>⌄</button>
 {failed&&<span role="alert">Déconnexion impossible</span>}
 {show&&<Modal id="notifications" onClose={()=>toggle(false)}><p className="eyebrow">MON CARNET</p><h2 id="notifications-title">Notifications</h2>
 {error && <p role="alert">{error}</p>}
 {!rows ? !error && "Chargement…" : rows.length === 0 ? emptyMessage : rows.map(row=><button className="grade-alert" key={row.id} onClick={()=>{
   toggle(false);
   onOpenNotification(row);
 }}>{!row.seen&&<strong>● Nouveau · </strong>}{notificationLabel(row)} ↗</button>)}</Modal>}
 </div>
}
export function GradeAccountTools({grades,navigate,...props}){
 return <AccountTools {...props} notifications={grades} emptyMessage="Aucune nouvelle note pour le moment."
  notificationLabel={row=>label(row.subject)+" · "+row.title} onOpenNotification={row=>{
   grades.mark(row.id);
   navigate("grades");
   requestAnimationFrame(()=>document.getElementById("note-"+row.id)?.scrollIntoView({block:"center"}));
  }}/>;
}
export function Grades({grades}){
 const [subject,filter]=useState("");
 const rows=(grades.rows||[]).filter(r=>!subject||r.subject===subject);
 const mean=rows.length?score(rows.reduce((a,r)=>a+r.score,0)/rows.length):"—";
 return <section className="grade-page"><div className="grade-hero"><div><span className="eyebrow">{assignment.level} · SEMESTRE 1</span><h1>Mes notes</h1><p>Retrouve tes résultats et les conseils de ton professeur.</p></div>
 <div className="grade-average"><small>{subject?label(subject):"Moyenne générale"}</small><strong>{mean} <small>/ 20</small></strong>{rows.length} évaluation{rows.length!==1?"s":""}</div></div>
 <div className="grade-head"><h2>Mes évaluations</h2><select aria-label="Filtrer par matière" value={subject} onChange={e=>filter(e.target.value)}><option value="">Toutes les matières</option>{studentSubjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
 {grades.error&&<p role="alert">{grades.error}</p>}
 {!grades.rows?null:!rows.length?<div className="grade-empty"><span>✦</span><h3>Pas encore de note{subject?" dans cette matière":""}</h3>La cloche te préviendra dès qu’un résultat sera publié.</div>:rows.map(r=><article key={r.id} id={"note-"+r.id} className="grade-row"><div><span className="eyebrow">{label(r.subject)} · {new Date(r.created).toLocaleDateString("fr-FR")}</span><h3>{r.title}</h3>{r.feedback&&<p>{r.feedback}</p>}{!r.seen&&<button className="text-link" onClick={()=>grades.mark(r.id)}>Marquer comme lue ✓</button>}</div><strong>{score(r.score)} / 20</strong></article>)}
 {rows.length>0&&<p className="notice">Chaque évaluation affichée compte autant dans la moyenne.</p>}</section>
}
export function PublishGrade(){
 const [sid,pick]=useState("");const [students,set]=useState([]),[status,msg]=useState(""),[busy,wait]=useState(false);
 useEffect(()=>{api("grade-students").then(r=>set(r.students)).catch(e=>msg(e.message))},[]);
 return <form className="aside-box accountform" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;wait(true);try{await api("grades",Object.fromEntries(new FormData(form)));form.reset();pick("");msg("Note publiée. L’élève a reçu une notification.")}catch(e){msg(e.message)}finally{wait(false)}}}><h2>Publier une note</h2>
 <label>Élève<select required name="student" value={sid} onChange={e=>pick(e.target.value)}><option value="">Choisir un élève</option>{students.map(s=><option key={s.id} value={s.id}>{s.name} · nº {s.id}</option>)}</select></label>
 <label>Matière<select name="subject">{studentSubjects.filter(x=>students.find(s=>String(s.id)===sid)?.subjects.includes(x.id)).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
 <label>Évaluation<input required name="title" maxLength={100}/></label><label>Note sur 20<input type="number" name="score" min="0" max="20" step="0.01" required/></label><label>Conseil à l’élève<textarea name="feedback" maxLength={600}/></label><button className="btn primary" disabled={busy||!students.length}>Publier la note</button><div role="status">{status}</div></form>
}
