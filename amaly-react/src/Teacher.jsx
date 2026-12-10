import React, { useEffect, useState } from "react";
import { api } from "./Auth";
import Books from "./Books";
import { AccountTools, PublishGrade } from "./Grades";
import { Modal } from "./components";
import WorkspaceHeader from "./WorkspaceHeader";
import QuizEditor, { blankQuiz } from "./QuizEditor";
import { TeacherRequests, useHelpRequests } from "./HelpRequests";
import "./teacher.css";
import "./path.css";

const pages = [
  ["home", "Accueil"], ["courses", "Cours"], ["evaluations", "Évaluations"],
  ["books", "Bibliothèque"], ["classes", "Classes"], ["requests", "Demandes"]
];
const pageIds = new Set([...pages.map(([id]) => id), "notes"]);
const currentPage = () => pageIds.has(location.hash.slice(1)) ? location.hash.slice(1) : "home";
const resources = [
  ["pdf", "PDF", "application/pdf"], ["image", "Image", "image/png,image/jpeg,image/webp,image/gif"],
  ["video", "Vidéo", "video/mp4,video/webm"]
];
const date = timestamp => new Date(timestamp).toLocaleDateString("fr-FR", { dateStyle: "long" });

function TeacherHome({ navigate }) {
  // Accueil professeur de madrassati-maak-amaly/frontend/amaly-school.jsx.
  return <>
    <section className="semester-hero teacher-hero">
      <div>
        <p className="eyebrow">Espace professeur</p>
        <h1>Enseigner.<br/><span>Faire grandir.</span></h1>
        <p>Prépare les cours et les quiz de tes classes.</p>
        <button className="btn primary" onClick={() => navigate("courses")}>Mes cours <span aria-hidden="true">→</span></button>
      </div>
      <img src="/illustrations/hero.svg" alt="" width="500" height="360"/>
    </section>
    <h2>Accès rapides</h2>
    <div className="teacher-shortcuts">
      {[["courses", "Cours", "▤"], ["evaluations", "Évaluations", "✎"], ["notes", "Saisie des notes", "✦"]].map(([id, title, icon]) =>
        <button key={id} className="path-step current" onClick={() => navigate(id)}>
          <span aria-hidden="true">{icon}</span><strong>{title}</strong><span aria-hidden="true">→</span>
        </button>
      )}
    </div>
  </>;
}

function TeacherClasses({ directory }) {
  // Fiches de classe et liste des élèves adaptées de madrassati-maak-amaly/web/school-teacher.js.
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState("");
  const room = directory.classes.find(item => item.id === selected);
  const key = value => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLocaleLowerCase("fr");
  const roster = directory.students.filter(student => student.classId === selected && key(student.name).includes(key(query)));
  if (room) return <section>
    <button className="text-link" onClick={() => { setSelected(null); setQuery(""); }}>← Mes classes</button>
    <h1>{room.name} · Mes élèves</h1>
    <div className="aside-box accountform">
      <label>Rechercher un élève<input type="search" value={query} onChange={event => setQuery(event.target.value)}/></label>
      <p role="status">{roster.length} élève{roster.length > 1 ? "s" : ""}</p>
      {roster.length ? <ul className="teacher-roster">{roster.map(student => <li key={student.id}>
        <span className="avatar" aria-hidden="true">{student.name[0]}</span>
        <strong>{student.name}</strong><span className="tag mint">{room.name}</span>
      </li>)}</ul> : <p>{query ? "Aucun élève ne correspond à la recherche." : "Aucun élève inscrit dans cette classe."}</p>}
    </div>
  </section>;
  return <section>
    <h1>Mes classes</h1>
    {directory.classes.length ? <div className="class-grid">{directory.classes.map(item => {
      const count = directory.students.filter(student => student.classId === item.id).length;
      return <article key={item.id} className="aside-box">
        <span className="tag mint">{item.subjectName}</span>
        <h2>{item.name}</h2>
        <p>{count} élève{count > 1 ? "s" : ""}</p>
        <button className="btn" onClick={() => setSelected(item.id)}>Voir les élèves</button>
      </article>;
    })}</div> : <p>Aucune classe ne vous est attribuée.</p>}
  </section>;
}

function StepEditor({ room, editor, onSave, onClose }) {
  const { item, chapter, groupCount } = editor;
  const [quiz, setQuiz] = useState(() => item?.quiz ?? blankQuiz());
  const [title, setTitle] = useState(item?.title ?? "");
  const [content, setContent] = useState(item?.text ?? item?.content ?? "");
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (generating) return;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      classId: room.id, parentId: chapter?.id ?? null, id: item?.id, title, content, quiz,
      group: Number(form.get("group")), remove: form.getAll("remove")
    };
    const request = new FormData();
    request.set("payload", JSON.stringify(payload));
    for (const [kind] of resources) {
      const file = form.get(kind);
      if (file?.size) request.set(kind, file);
    }
    try {
      const response = await fetch("/api/teacher/path", { method: "POST", body: request });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      onSave(result.chapters);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const chapterText = chapter ? "" : item?.lessons.map(lesson => lesson.title + "\n" + lesson.text).join("\n\n") ?? "";
  return <div className="path-content">
    <h2>{item ? "Modifier" : "Ajouter"} {chapter ? "un cours" : "un chapitre"}</h2>
    <form className="accountform teacher-editor" onSubmit={submit}>
      <fieldset disabled={busy}>
        <label>Titre<input required maxLength={150} value={title} onChange={event => setTitle(event.target.value)}/></label>
        {chapter && <label>Étape de déblocage<select name="group" defaultValue={editor.group}>
          {Array.from({length: groupCount}, (_, i) => <option key={i+1} value={i+1}>Étape {i+1}</option>)}
        </select></label>}
        <label>{chapter ? "Contenu du cours" : "Objectifs ou contenu du chapitre"}
          <textarea maxLength={10000} rows={5} value={content} onChange={event => setContent(event.target.value)}/>
        </label>
        {chapter && <fieldset className="teacher-attachments"><legend>Supports du cours · 40 Mo par fichier</legend>
          {resources.map(([kind, label, accept]) => <div key={kind}>
            <label>{label}<input type="file" name={kind} accept={accept}/></label>
            {item?.resources[kind] && <>
              <a href={item.resources[kind].url} target="_blank" rel="noreferrer">{item.resources[kind].name} ↗</a>
              <label className="teacher-checkbox"><input type="checkbox" name="remove" value={kind}/> Retirer ce support</label>
            </>}
          </div>)}
        </fieldset>}
        <QuizEditor quiz={quiz} onChange={setQuiz} onGenerating={setGenerating}
          generationContext={() => ({ classId:room.id, title, content:[content, chapterText].filter(Boolean).join("\n\n") })}/>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="teacher-toolbar">
        <button type="button" className="btn" disabled={busy} onClick={onClose}>Annuler</button>
        <button className="btn primary" disabled={busy || generating}>{busy ? "Enregistrement…" : "Enregistrer avec le quiz"}</button>
      </div>
    </form>
  </div>;
}

function CoursePlanner({ classes }) {
  const [classId, setClassId] = useState(classes[0]?.id ?? null);
  const [chapters, setChapters] = useState(null);
  const [openChapter, setOpenChapter] = useState(null);
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const room = classes.find(item => item.id === classId);
  useEffect(() => {
    if (!room) return;
    let active = true;
    api("teacher/path?classId=" + room.id).then(result => {
      if (active) setChapters(result.chapters);
    }).catch(e => {
      if (active) setError(e.message);
    });
    return () => { active = false; };
  }, [room]);

  async function rearrange(payload) {
    setBusy(true);
    setError("");
    try {
      const data = await api("teacher/path", { classId, ...payload });
      setChapters(data.chapters);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function editLesson(chapter, item, group) {
    const lastGroup = Math.max(0, ...chapter.lessons.map(lesson => lesson.group));
    setEditor({ chapter, item, group, groupCount: Math.min(99, lastGroup + 1) });
  }

  if (!room) return <><h1>Cours</h1><p>Aucune classe ne vous est attribuée.</p></>;
  return <section className="course-detail teacher-planner">
    <div className="semester-hero teacher-section-title">
      <div><h1>Mes cours</h1>
      <p>Placez dans la même étape les cours qui peuvent être suivis en parallèle. L’étape suivante s’ouvre quand tous les cours de l’étape sont validés.</p></div>
    </div>
    <div className="teacher-toolbar">
      <label>Classe <select value={classId} disabled={!!editor || busy} onChange={event => {
        setChapters(null); setError(""); setOpenChapter(null); setClassId(Number(event.target.value));
      }}>{classes.map(item => <option key={item.id} value={item.id}>{item.name} · {item.subjectName}</option>)}</select></label>
      <button className="btn primary" disabled={!chapters || !!editor || busy} onClick={() => setEditor({})}>Ajouter un chapitre</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {!chapters && !error && <p role="status">Chargement du parcours…</p>}
    {editor && !editor.chapter && !editor.item && <StepEditor room={room} editor={editor}
      onSave={updated => { setChapters(updated); setEditor(null); }} onClose={() => setEditor(null)}/>}
    {chapters?.map((chapter, index) => {
      const open = openChapter === chapter.id;
      const groups = [...new Set(chapter.lessons.map(lesson => lesson.group))];
      return <section key={chapter.id} className="teacher-chapter">
        <div className="teacher-chapter-heading">
          <button className="path-step current" aria-expanded={open} disabled={!!editor && !open || busy} onClick={() => {
            if (!editor) setOpenChapter(open ? null : chapter.id);
          }}><span className="path-circle" aria-hidden="true">{index + 1}</span><strong>{chapter.title}</strong>
            <small>{chapter.lessons.length ? chapter.lessons.length + " cours" : "Brouillon"}</small>
          </button>
          <div className="teacher-order">
            <button className="btn" aria-label={"Monter " + chapter.title} disabled={!!editor || busy || index === 0} onClick={() => rearrange({action:"move", id:chapter.id, direction:-1})}>↑</button>
            <button className="btn" aria-label={"Descendre " + chapter.title} disabled={!!editor || busy || index === chapters.length - 1} onClick={() => rearrange({action:"move", id:chapter.id, direction:1})}>↓</button>
          </div>
        </div>
        {open && <div className="path-lessons">
          <div className="teacher-toolbar">
            <button className="btn" disabled={!!editor} onClick={() => setEditor({item:chapter})}>Modifier le chapitre et son quiz</button>
            <button className="btn primary" disabled={!!editor} onClick={() => editLesson(chapter, null, Math.min(99, Math.max(0,...groups) + 1))}>Ajouter un cours</button>
          </div>
          {editor?.item?.id === chapter.id && <StepEditor room={room} editor={editor}
            onSave={updated => { setChapters(updated); setEditor(null); }} onClose={() => setEditor(null)}/>}
          {groups.map(group => <section key={group} className="teacher-group">
            <div className="teacher-toolbar"><h3>Étape {group}</h3><button className="text-link" disabled={!!editor}
              onClick={() => editLesson(chapter, null, group)}>Ajouter un cours à cette étape</button></div>
            {chapter.lessons.filter(lesson => lesson.group === group).map(lesson => <div key={lesson.id}>
              <div className="teacher-lesson-row">
                <button className="path-step done" disabled={!!editor || busy} onClick={() => editLesson(chapter, lesson, group)}>
                  <strong>{lesson.title}</strong><small>Modifier</small>
                </button>
                <label className="teacher-group-picker">Étape <select aria-label={"Étape de " + lesson.title} value={group}
                  disabled={!!editor || busy} onChange={event => rearrange({
                    action:"group", id:lesson.id, group:Number(event.target.value)
                  })}>
                  {Array.from({length:Math.min(99, Math.max(...groups) + 1)}, (_, i) =>
                    <option key={i+1} value={i+1}>{i+1}</option>)}
                </select></label>
              </div>
              {editor?.item?.id === lesson.id && <StepEditor room={room} editor={editor}
                onSave={updated => { setChapters(updated); setEditor(null); }} onClose={() => setEditor(null)}/>}
            </div>)}
          </section>)}
          {editor?.chapter?.id === chapter.id && !editor.item && <StepEditor room={room} editor={editor}
            onSave={updated => { setChapters(updated); setEditor(null); }} onClose={() => setEditor(null)}/>}
        </div>}
      </section>;
    })}
  </section>;
}

function ReplacementEditor({ failure, onSave, onClose }) {
  const [quiz, setQuiz] = useState(blankQuiz);
  const [content, setContent] = useState(failure.reference ?? "");
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (generating) return;
    setBusy(true);
    setError("");
    try {
      const data = await api("teacher/replacement", {
        classId:failure.classId, stepId:failure.stepId, studentId:failure.studentId, failedAt:failure.failedAt, quiz
      });
      onSave(data.failures);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return <div className="path-content">
    <h3>Quiz de reprise pour {failure.studentName}</h3>
    <form className="accountform teacher-editor" onSubmit={submit}>
      <fieldset disabled={busy}>
        <label>Contenu pédagogique à évaluer<textarea value={content} maxLength={10000} rows={4}
          onChange={event => setContent(event.target.value)}/></label>
        <QuizEditor quiz={quiz} onChange={setQuiz} onGenerating={setGenerating} generationContext={() => ({classId:failure.classId,title:failure.title,content})}/>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="teacher-toolbar">
        <button type="button" className="btn" disabled={busy} onClick={onClose}>Annuler</button>
        <button className="btn primary" disabled={busy || generating}>Enregistrer le quiz de reprise</button>
      </div>
    </form>
  </div>;
}

function Evaluations() {
  const [failures, setFailures] = useState(null);
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api("teacher/evaluations").then(data => {
      if (active) setFailures(data.failures);
    }).catch(e => {
      if (active) setError(e.message);
    });
    return () => { active = false; };
  }, []);
  const groups = new Map();
  for (const failure of failures ?? []) {
    const key = failure.classId + "/" + failure.stepId;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(failure);
  }
  return <section>
    <h1>Évaluations</h1>
    {error && <p role="alert">{error}</p>}
    {!failures && !error && <p role="status">Chargement…</p>}
    {failures?.length === 0 && <p>Aucun quiz non validé dans vos classes.</p>}
    <div className="teacher-evaluations">{[...groups].map(([key, entries]) => {
      const [first] = entries;
      return <article key={key} className="aside-box">
        <span className="eyebrow">{first.className} · {first.subjectName} · {first.kind === "chapter" ? "Chapitre" : "Cours"}</span>
        <h2>{first.title}</h2>
        {entries.map(failure => <div className="teacher-failure" key={failure.studentId}>
          <div><strong>{failure.studentName}</strong><p>{failure.score.toLocaleString("fr-FR", {maximumFractionDigits:2})}/20 · Reprise à partir du {date(failure.retryAt)}</p></div>
          <button className="btn" disabled={!!editor} onClick={() => setEditor(failure)}>
            {failure.replacement ? "Remplacer le quiz de reprise" : "Créer un quiz de reprise"}
          </button>
          {editor === failure && <ReplacementEditor failure={failure} onClose={() => setEditor(null)}
            onSave={updated => { setFailures(updated); setEditor(null); }}/>}
        </div>)}
      </article>;
    })}</div>
  </section>;
}

export default function Teacher({ user, onLogout }) {
  const [page, setPage] = useState(currentPage);
  const [directory, setDirectory] = useState(null);
  const [error, setError] = useState("");
  const [account, setAccount] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const requests = useHelpRequests();
  useEffect(() => {
    const change = () => setPage(currentPage());
    window.addEventListener("hashchange", change);
    let active = true;
    api("teacher/classes").then(data => {
      if (active) setDirectory(data);
    }).catch(e => {
      if (active) setError(e.message);
    });
    return () => { active = false; window.removeEventListener("hashchange", change); };
  }, []);
  function navigate(id, requestId = null) {
    setSelectedRequest(requestId === null ? null : { id: requestId });
    location.hash = id;
    setPage(id);
    window.scrollTo(0, 0);
  }

  return <>
    <WorkspaceHeader {...{pages, page, navigate}}>
      <AccountTools name={user.name} notifications={requests} role="Professeur"
        emptyMessage="Aucune demande d’aide pour le moment."
        notificationLabel={item => `Demande d’aide · ${item.studentName} · ${item.subjectName}`}
        onOpenNotification={item => {
          if (!item.seen) requests.mark(item.id);
          navigate("requests", item.id);
        }}
        onLogout={onLogout} profile={() => setAccount(true)}/>
    </WorkspaceHeader>
    <main className="shell teacher-space">
      {page === "home" && <TeacherHome navigate={navigate}/>}
      {page === "evaluations" && <Evaluations/>}
      {page === "books" && <Books/>}
      {page === "notes" && <PublishGrade/>}
      {page === "requests" && <TeacherRequests inbox={requests} selection={selectedRequest}/>}
      {["courses", "classes"].includes(page) && (error ? <p role="alert">{error}</p>
        : !directory ? <p role="status">Chargement des classes…</p>
        : page === "courses" ? <CoursePlanner classes={directory.classes}/> : <TeacherClasses directory={directory}/>)}
    </main>
    {account && <Modal id="teacher-account" onClose={() => setAccount(false)}>
      <h2 id="teacher-account-title">{user.name}</h2><p>Professeur · {user.email}</p>
      {user.school.subjects.map(subject => <p key={subject.id}>{subject.name}</p>)}
    </Modal>}
  </>;
}
