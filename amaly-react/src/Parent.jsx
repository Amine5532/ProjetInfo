import React, { useEffect, useState } from "react";
import { api } from "./Auth";
import { Modal } from "./components";
import { AccountTools } from "./Grades";
import { HelpRequestForm } from "./HelpRequests";
import WorkspaceHeader from "./WorkspaceHeader";
import "./parent.css";

const pages = [
  ["home", "Accueil"], ["notes", "Notes"], ["progress", "Progrès"], ["report", "Bulletin"], ["requests", "Demandes"]
];
const currentPage = () => pages.find(([id])=>"#"+id===location.hash)?.[0] ?? "home";
const score = value => value == null ? "—" : new Intl.NumberFormat("fr-FR",{ maximumFractionDigits:2 }).format(value);
const date = value => new Intl.DateTimeFormat("fr-FR",{dateStyle:"long",timeZone:"Africa/Casablanca"})
  .format(new Date(typeof value==="string" ? value+"T12:00:00Z" : value));
const unitsOf = plan => plan.chapters.flatMap(chapter=>[...chapter.lessons,chapter]);
const unitLabel = unit => (unit.kind==="chapter" ? "Chapitre" : "Cours")+" · "+unit.title;
const statusOf = unit => unit.done ? "Validé" : unit.result && !unit.result.passed ? "À reprendre"
  : unit.state==="current" ? "Disponible" : "À venir";

function OverviewCards({overview, child, navigate}) {
  const published = overview?.plans.filter(plan=>plan.published) ?? [];
  const units = published.flatMap(unitsOf);
  const lessons = units.filter(unit=>unit.kind==="lesson");
  const chapters = units.filter(unit=>unit.kind==="chapter");
  const counters = [
    ["Cours validés",lessons.filter(unit=>unit.done).length,lessons.length],
    ["Chapitres validés",chapters.filter(unit=>unit.done).length,chapters.length],
    ["Étapes à reprendre",units.filter(unit=>!unit.done && unit.result && !unit.result.passed).length]
  ];
  return <section id="parent-suivi" className="aside-box parent-summary">
    {child && <div className="parent-child">
      <span className="avatar" aria-hidden="true">{child.name[0]}</span>
      <div><h3>{child.name}</h3><p>{child.classroom}</p></div>
    </div>}
    {!child && <p>Aucun élève associé à ce compte.</p>}
    {child && overview && (units.length ? <>
      <div className="parent-counters">{counters.map(([label,done,total])=><div key={label}>
        <strong>{done}{total===undefined ? "" : " / "+total}</strong><span>{label}</span>
      </div>)}</div>
      <button className="text-link" onClick={()=>navigate("progress")}>Voir le détail du parcours →</button>
    </> : <p>Aucun parcours de classe publié pour le moment.</p>)}
  </section>;
}

function ParentHome({overview,child,navigate}) {
  // Accueil famille de Madrassati Maâk AMALY, adapté aux parcours et aux demandes d’aide.
  return <>
    <section className="semester-hero parent-hero">
      <div><p className="eyebrow">Espace parent</p>
        <h1>De petits pas.<br/><span>Ensemble.</span></h1>
        <p>Retrouvez les résultats, les progrès et les demandes d’aide de votre enfant.</p>
        <button className="btn primary" onClick={()=>navigate("notes")}>Voir ses résultats →</button>
      </div>
      <img src="/illustrations/hero.svg" alt="" width="500" height="360"/>
    </section>
    <h2>Accès rapides</h2>
    <div className="parent-shortcuts">
      {[["home","Accueil"],["notes","Notes"],["progress","Progrès"]].map(([id,label])=>
        <button className="path-step current" key={id} onClick={()=>id==="home"
          ? document.getElementById("parent-suivi")?.scrollIntoView({block:"start"}) : navigate(id)}>
          <strong>{label}</strong><span aria-hidden="true">→</span>
        </button>)}
    </div>
    <h2 className="parent-summary-title">Suivi de mon enfant</h2>
    <OverviewCards {...{overview,child,navigate}}/>
  </>;
}

function ScoreTable({chapter}) {
  return <div className="parent-table-wrap">
    <table className="parent-table">
      <thead><tr><th scope="col">Évaluation</th><th scope="col">Note / 20</th><th scope="col">Statut</th><th scope="col">Dernière tentative</th></tr></thead>
      <tbody>{[...chapter.lessons,chapter].map(unit=><tr key={unit.id}>
        <th scope="row">{unit.kind==="chapter" ? "Quiz du chapitre" : unit.title}</th>
        <td>{score(unit.result?.score)}</td><td>{statusOf(unit)}</td>
        <td>{unit.result ? date(unit.result.takenAt) : "—"}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function ParentNotes({overview}) {
  const [subject,setSubject] = useState("");
  const shown = overview.plans.filter(plan=>!subject || subject===plan.id);
  const teacherNotes = overview.publishedGrades.filter(row=>!subject || subject===row.subject);
  return <section>
    <div className="parent-toolbar">
      <h1>Notes</h1>
      <label>Matière <select value={subject} onChange={event=>setSubject(event.target.value)}>
        <option value="">Toutes les matières</option>
        {overview.plans.map(plan=><option key={plan.id} value={plan.id}>{plan.name}</option>)}
      </select></label>
    </div>
    {shown.length===0 && <p>Aucune matière attribuée.</p>}
    <div className="parent-stack">{shown.map(plan=><article className="aside-box" key={plan.id}>
      <h2>{plan.name}</h2>
      {!plan.published && <p>Parcours d’exemple</p>}
      {plan.chapters.map(chapter=><section key={chapter.id}>
        <h3>{chapter.title}</h3><ScoreTable chapter={chapter}/>
      </section>)}
    </article>)}</div>
    {teacherNotes.length>0 && <section className="aside-box parent-extra">
      <h2>Notes publiées par le professeur</h2>
      <ul>{teacherNotes.map(note=><li key={note.id}><strong>{note.title}</strong> · {score(note.score)}/20
        {note.feedback && <p>{note.feedback}</p>}</li>)}</ul>
    </section>}
  </section>;
}

function ParentProgress({overview, view, setView}) {
  const weekly = view==="semaine";
  const plans = overview.plans.filter(plan=>plan.published);
  return <section>
    <h1>Progrès</h1>
    <div className="parent-toolbar parent-progress-tabs">
      <div>{[["general","En général"],["semaine","Cette semaine"]].map(([id,label])=>
        <button key={id} className={"chip "+(id===view?"selected":"")} aria-pressed={id===view} onClick={()=>setView(id)}>{label}</button>)}</div>
      {weekly && <span>Du {date(overview.week.start)} au {date(overview.week.end)}</span>}
    </div>
    {weekly && <p>Les objectifs proposés suivent les cours et quiz actuellement accessibles dans chaque matière.</p>}
    {plans.length===0 && <p>Aucun parcours de classe publié pour le moment.</p>}
    <div className="parent-stack">
      {plans.map(plan=>{
        const units=unitsOf(plan);
        const done=units.filter(unit=>unit.done);
        const objectives=units.filter(unit=>unit.state==="current"&&!unit.done);
        const completedThisWeek=units.filter(unit=>unit.doneThisWeek);
        return <article className="aside-box" key={plan.id}>
          <h2>{plan.name}</h2>
          {weekly ? <div className="parent-week">
            <div><h3>À travailler</h3>{objectives.length ? <ul>{objectives.map(unit=><li key={unit.id}>
              {unitLabel(unit)}{unit.result&&!unit.result.passed && <small> · À reprendre</small>}
            </li>)}</ul> : <p>Aucune étape à travailler.</p>}</div>
            <div><h3>Validés cette semaine</h3>{completedThisWeek.length ? <ul>{completedThisWeek.map(unit=>
              <li key={unit.id}>{unitLabel(unit)}</li>)}</ul> : <p>Aucune validation enregistrée cette semaine.</p>}</div>
          </div> : <>
            <div className="parent-progress-meter">
              <progress aria-label={"Progression en "+plan.name} value={done.length} max={units.length}/>
              <span>{done.length} / {units.length} étapes validées</span>
            </div>
            {plan.chapters.map(chapter=><section className="parent-path" key={chapter.id}>
              <h3>{chapter.title} <small>· {statusOf(chapter)}</small></h3>
              <ul>{chapter.lessons.map(lesson=><li key={lesson.id}>{lesson.title} <small>· {statusOf(lesson)}</small></li>)}</ul>
            </section>)}
          </>}
        </article>;
      })}
    </div>
  </section>;
}

function Bulletin({report}) {
  return <article className="aside-box parent-report">
    <p className="eyebrow">AMALY · Enseignement primaire</p>
    <h2>{report.level ? "Bulletin de niveau · "+report.level+"AP" : "Bulletin de niveau"}</h2>
    {report.classroom && <p>Classe {report.classroom}{report.issued ? " · Émis le "+date(report.issued) : ""}</p>}
    {report.marks.length>0 && <div className="parent-table-wrap"><table className="parent-table">
      <thead><tr><th scope="col">Matière</th><th scope="col">Étapes validées</th><th scope="col">Note / 20</th><th scope="col">Coefficient</th></tr></thead>
      <tbody>{report.marks.map(mark=><tr key={mark.id}>
        <th scope="row">{mark.name}</th><td>{mark.total ? mark.done+" / "+mark.total : "Parcours à publier"}</td>
        <td>{score(mark.score)}</td><td>{score(mark.coefficient)}</td>
      </tr>)}</tbody>
      {report.average!==null && <tfoot><tr><th scope="row" colSpan={2}>Moyenne générale</th><td colSpan={2}>{score(report.average)} / 20</td></tr></tfoot>}
    </table></div>}
    {!report.complete && <p>Le bulletin final s’ouvre après la validation de toutes les matières du niveau.</p>}
    {report.missingWeights && <p>Une grille de coefficients validée par l’établissement est nécessaire pour calculer la moyenne générale.</p>}
    {report.complete && report.missingScores && <p>Certaines validations anciennes n’ont pas de note enregistrée.</p>}
    {report.complete && !report.missingWeights && !report.missingScores && report.average===null && <p>La grille doit contenir au moins un coefficient positif.</p>}
    <p>La note de matière correspond à la moyenne des quiz validés de cours et de chapitres.</p>
  </article>;
}

function ParentReport({overview}) {
  const {report,history}=overview;
  const matchesCurrent = item=>item.classroom===report.classroom && item.level===report.level;
  const current = report.average === null ? report : history.find(matchesCurrent) ?? report;
  return <section>
    <div className="parent-toolbar"><h1>Bulletin</h1>
      {current.average!==null && <button className="btn" onClick={()=>window.print()}>Imprimer</button>}
    </div>
    <Bulletin report={current}/>
    {history.some(item=>!matchesCurrent(item)) && <details className="parent-extra">
      <summary>Bulletins précédents</summary>
      {history.filter(item=>!matchesCurrent(item)).map(item=><Bulletin key={item.issued+"-"+item.classroom} report={item}/>)}
    </details>}
  </section>;
}

export default function Parent({user,onLogout}) {
  const [page,setPage] = useState(currentPage);
  const [account,setAccount] = useState(false);
  const [chosen,setChosen] = useState(null);
  const [progressView,setProgressView] = useState("general");
  const [data,setData] = useState(null);
  const [error,setError] = useState("");
  useEffect(()=>{
    const sync=()=>setPage(currentPage());
    window.addEventListener("hashchange",sync);
    return()=>window.removeEventListener("hashchange",sync);
  },[]);
  useEffect(()=>{
    let active=true;
    api("parent-overview"+(chosen===null?"":"?childId="+chosen)).then(result=>{
      if(active){setData(result);setError("");}
    }).catch(e=>{if(active)setError(e.message)});
    return()=>{active=false};
  },[chosen,page]);
  function navigate(id) { location.hash=id; setPage(id); window.scrollTo(0,0); }
  const childId=chosen ?? data?.childId;
  const child=data?.children.find(item=>item.id===childId);
  const overview=data?.childId===childId ? data?.overview : null;
  return <>
    <WorkspaceHeader {...{pages,page,navigate}} brandIcon="/illustrations/amaly-star.svg">
      <AccountTools name={user.name} role="Parent" onLogout={onLogout} profile={()=>setAccount(true)}
        notifications={{rows:[]}} emptyMessage="Aucune notification pour le moment."
        notificationLabel={()=>""} onOpenNotification={()=>{}}/>
    </WorkspaceHeader>
    <main className="shell parent-space">
      {data?.children.length>1 && <div className="parent-student-picker">
        <label>Élève suivi <select value={childId} onChange={event=>{setError("");setChosen(Number(event.target.value));}}>
          {data.children.map(item=><option key={item.id} value={item.id}>{item.name}{item.classroom ? " · "+item.classroom : ""}</option>)}
        </select></label>
      </div>}
      {error && <p role="alert">{error}</p>}
      {!error && (!data||child&&!overview) && <p role="status">Chargement du suivi…</p>}
      {page==="home" && data && <ParentHome {...{overview,child,navigate}}/>}
      {page==="notes" && overview && <ParentNotes key={childId} overview={overview}/>}
      {page==="progress" && overview && <ParentProgress overview={overview} view={progressView} setView={setProgressView}/>}
      {page==="report" && overview && <ParentReport overview={overview}/>}
      {page==="requests" && child && <HelpRequestForm key={childId} childId={childId}/>}
      {page!=="home" && data && !data.children.length && <p>Aucun élève associé à ce compte.</p>}
    </main>
    {account && <Modal id="parent-account" onClose={()=>setAccount(false)}>
      <h2 id="parent-account-title">{user.name}</h2><p>Parent · {user.email}</p>
    </Modal>}
  </>;
}
