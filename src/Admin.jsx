import React,{useEffect,useState} from "react";
import {api} from "./Auth";
import {Modal} from "./components";
import "./admin.css";
const roles={student:"Élève",parent:"Parent",teacher:"Professeur",admin:"Administrateur"};
function PrimaryCoefficients({subjects, weights, onSave}){
 const [level,setLevel]=useState(3);
 const [status,setStatus]=useState("");
 const [busy,setBusy]=useState(false);
 const values=new Map(weights.filter(row=>row.level===level).map(row=>[row.subject,row.weight]));
 async function save(event){
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  const selected=Object.fromEntries(subjects.flatMap(({id})=>{
   const value=fields.get(id);
   return value===""?[]:[[id,Number(value)]];
  }));
  setBusy(true);
  setStatus("");
  try{
   await api("admin",{action:"coefficients",level,weights:selected});
   await onSave();
   setStatus("Grille enregistrée.");
  }catch(error){setStatus(error.message)}finally{setBusy(false)}
 }
 return <section className="aside-box">
  <h2>Coefficients du primaire</h2>
  <p>Saisissez la grille validée par l’établissement pour chaque niveau. Zéro permet d’exclure une matière de la moyenne générale.</p>
  <form className="accountform" key={level} onSubmit={save}>
   <label>Niveau <select value={level} disabled={busy} onChange={event=>{setLevel(Number(event.target.value));setStatus("");}}>
    {[1,2,3,4,5,6].map(value=><option key={value} value={value}>{value}AP</option>)}
   </select></label>
   <div className="primary-weight-grid">{subjects.map(item=><label key={item.id}>{item.name}
    <input type="number" min="0" step="any" name={item.id} defaultValue={values.get(item.id)??""}/>
   </label>)}</div>
   <button className="btn primary" disabled={busy}>Enregistrer les coefficients</button>
  </form>
  <p role="status">{status}</p>
 </section>;
}
export default function Admin(){
 const [data,set]=useState({rooms:[],subjects:[],users:[]}),[tab,view]=useState("Comptes"),[form,show]=useState(null),[role,choose]=useState("student"),[assignments,teach]=useState({}),[q,search]=useState(""),[type,filter]=useState(""),[status,msg]=useState(""),[busy,wait]=useState(false);
 const {rooms,users,subjects,weights=[]}=data;
 const students=users.filter(u=>u.role==="student");
 const title=id=>subjects.find(x=>x.id===id)?.name;
 const group=id=>rooms.find(c=>c.id===id)?.name||"Sans classe";
 async function load(){set(await api("admin"))}
 useEffect(()=>{load().catch(e=>msg(e.message))},[]);
 function start(action,item={}){msg("");choose(item.role||"student");teach(Object.fromEntries((item.teachingAssignments||[]).map(entry=>[entry.subject,entry.classes])));show({...item,action})}
 async function submit(e){
  e.preventDefault();const fields=new FormData(e.currentTarget);
  const body={...Object.fromEntries(fields),action:form.action,id:form.id,role,items:fields.getAll("items"),teachingAssignments:Object.entries(assignments).map(([subject,classes])=>({subject,classes})),children:fields.getAll("children"),pending:fields.has("pending")};
  wait(true);msg("");
  try{await api(form.action==="new"?"users":"admin",body);await load();show(null);msg("Enregistré avec succès.");search("");filter("")}catch(e){msg(e.message)}finally{wait(false)}
 }
 const results=users.filter(u=>(!type||u.role===type)&&(u.name+" "+u.email).toLowerCase().includes(q.trim().toLowerCase()));
 const action={"Comptes":"new","Classes":"room","Matières":"subject"}[tab];
 const titles={new:"Créer un compte",edit:"Modifier l’affectation",room:"Créer une classe",subject:"Ajouter une matière"};
 return <section className="school-admin">
 <div className="dash">{[[students.length,"Élèves"],[users.filter(u=>u.role==="teacher"&&u.active).length,"Professeurs actifs"],[rooms.length,"Classes"],[users.filter(u=>!u.active).length,"À activer"]].map(([n,t])=><div key={t}><strong>{n}</strong>{t}</div>)}</div>
 <div className="adminbar">{["Comptes","Classes","Matières","Coefficients"].map(t=><button key={t} className={"chip "+(t===tab?"selected":"")} onClick={()=>{view(t);msg("")}}>{t}</button>)}{action&&<button className="btn primary" onClick={()=>start(action)}>＋ {titles[action]}</button>}</div>
 {!form&&<p role="status">{status}</p>}
 {tab==="Comptes"&&<><div className="adminbar"><input type="search" placeholder="Nom ou identifiant…" aria-label="Rechercher un compte" value={q} onChange={e=>search(e.target.value)}/><select aria-label="Filtrer les rôles" value={type} onChange={e=>filter(e.target.value)}><option value="">Tous les rôles</option>{Object.entries(roles).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
 {!rooms.length&&<p className="notice">Commence par créer une classe et choisir ses matières dans Classes.</p>}
 {!results.length&&<p>Aucun compte trouvé.</p>}
 {results.map(u=><div className="roster" key={u.id}><span className="avatar">{u.name[0]}</span><div><b>{u.name}</b><small>{u.email}</small></div><div>{roles[u.role]}<small>{u.role==="student"?group(u.classId):u.role==="teacher"?u.teachingAssignments?.map(entry=>title(entry.subject)+" · "+entry.classes.map(group).join(", ")).join(" / ")||"À affecter":students.filter(x=>(u.children||[u.child]).includes(x.id)).map(x=>x.name).join(" · ")}</small></div><span className={"chip "+(!u.active?"selected":"")}>{u.active?"Actif":"À activer"}</span>{u.role!=="admin"&&<button className="text-link" onClick={()=>start("edit",u)}>Modifier ↗</button>}</div>)}</>}
 {tab==="Classes"&&<div className="class-grid">{!rooms.length&&<p>Crée ta première classe pour y inscrire les élèves.</p>}{rooms.map(c=><article key={c.id} className="aside-box"><span className="eyebrow">{c.level}AP · {students.filter(u=>u.classId===c.id).length} élève(s)</span><h2>{c.name}</h2><p>{c.items.map(title).join(" · ")}</p><div className="adminbar"><button className="btn" onClick={()=>start("new",{classId:c.id})}>＋ Élève</button><button className="text-link" onClick={()=>start("room",c)}>Modifier la classe</button></div></article>)}</div>}
 {tab==="Matières"&&<div className="subject-grid">{subjects.map(s=><div key={s.id} style={{background:s.color}}><b>{s.name}</b><small>{s.id.startsWith("extra")?"Personnalisée":"Préinstallée"} · {rooms.filter(c=>c.items.includes(s.id)).length} classe(s)</small></div>)}</div>}
 {tab==="Coefficients"&&<PrimaryCoefficients {...{subjects,weights}} onSave={load}/>}
 {form&&<Modal id="manage" onClose={()=>{show(null);msg("")}}><h2 id="manage-title">{form.id&&form.action==="room"?"Modifier la classe":titles[form.action]}</h2>
 <form className="accountform" onSubmit={submit}>
 {form.action==="room"?<><label>Nom de la classe<input name="name" required maxLength={45} defaultValue={form.name} placeholder="Ex. CE2 A"/></label><label>Niveau<select name="level" defaultValue={form.level||3}>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n}AP · primaire</option>)}</select></label><fieldset><legend>Matières de la classe</legend>{subjects.map(s=><label key={s.id}><input type="checkbox" name="items" value={s.id} defaultChecked={form.items?.includes(s.id)}/>{s.name}</label>)}</fieldset></>:form.action==="subject"?<label>Nom de la matière<input name="name" required maxLength={55} placeholder="Ex. Robotique"/></label>:<>
 {form.id?<strong>{form.name} · {roles[role]}</strong>:<><label>Nom complet<input name="name" placeholder="Prénom et nom" required maxLength={60}/></label><label>Rôle<select value={role} onChange={e=>choose(e.target.value)}>{Object.entries(roles).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Identifiant / e-mail<input type="email" name="email" required autoComplete="off"/></label><label>Mot de passe initial · 12 caractères minimum<input name="password" required type="password" minLength={12} autoComplete="new-password"/></label></>}
 {role==="student"&&<label>Classe<select name="classId" required defaultValue={form.classId||""}><option value="">Choisir une classe</option>{rooms.map(c=><option key={c.id} value={c.id}>{c.name} · {c.level}AP</option>)}</select></label>}
 {role==="parent"&&<fieldset><legend>Élèves suivis</legend>{students.map(u=><label key={u.id}>
   <input type="checkbox" name="children" value={u.id} defaultChecked={(form.children||[form.child]).includes(u.id)}/>{u.name} · {group(u.classId)}
  </label>)}{!students.length&&<p>Crée d’abord un compte élève.</p>}</fieldset>}
 {role==="teacher"&&<>
  <fieldset><legend>Matières enseignées</legend>{subjects.map(s=><label key={s.id}>
   <input type="checkbox" checked={Object.hasOwn(assignments,s.id)} onChange={event=>{
    const checked=event.target.checked;
    teach(current=>{
     const next={...current};
     if(checked)next[s.id]=[];
     else delete next[s.id];
     return next;
    });
   }}/>{s.name}
  </label>)}</fieldset>
  {subjects.filter(s=>Object.hasOwn(assignments,s.id)).map(s=><fieldset key={s.id}>
   <legend>Classes enseignées en {s.name}</legend>
   {rooms.filter(c=>c.items.includes(s.id)).map(c=><label key={c.id}>
    <input type="checkbox" checked={assignments[s.id].includes(c.id)} onChange={event=>{
     const checked=event.target.checked;
     teach(current=>({...current,[s.id]:checked?[...current[s.id],c.id]:current[s.id].filter(id=>id!==c.id)}));
    }}/>{c.name} · {c.level}AP
   </label>)}
   {!rooms.some(c=>c.items.includes(s.id))&&<p>Aucune classe ne propose cette matière.</p>}
  </fieldset>)}
 </>}
 {role!=="admin"&&<label><input type="checkbox" name="pending" defaultChecked={form.active===false}/> Activation à confirmer</label>}</>}
 {status&&<p role="alert">{status}</p>}<div className="adminbar"><button type="button" className="btn" onClick={()=>{show(null);msg("")}}>Annuler</button><button className="btn primary" disabled={busy}>{form.id?"Enregistrer":titles[form.action]}</button></div>
 </form></Modal>}
 </section>
}
