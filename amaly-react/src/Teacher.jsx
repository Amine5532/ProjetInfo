import React, { useEffect, useRef, useState } from "react";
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

function TeacherHome({ user, directory, error, navigate }) {
  // Accueil professeur et tableau de bord de Madrassati Maâk AMALY.
  const classes = directory?.classes ?? [];
  const counts = new Map();
  for (const student of directory?.students ?? []) {
    counts.set(student.classId, (counts.get(student.classId) ?? 0) + 1);
  }
  const subjects = [...new Set((directory?.scopes ?? classes).map(room => room.subjectName))];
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
    <div className="teacher-dashboard-title teacher-toolbar">
      <div>
        <h2>{user.name}</h2>
        {subjects.length > 0 && <p>{subjects.join(" · ")}</p>}
      </div>
      <button className="btn primary" disabled={!classes.length}
        onClick={() => navigate("courses", { courseAction: "course" })}>Ajouter un cours</button>
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="teacher-dashboard">
      <section className="aside-box">
        <div className="teacher-toolbar">
          <h2>Mes classes</h2>
          <button className="text-link" onClick={() => navigate("classes")}>Voir tout</button>
        </div>
        {!directory && !error && <p role="status">Chargement des classes…</p>}
        {directory && !classes.length && <p>Aucune classe ne vous est attribuée.</p>}
        {classes.length > 0 && <ul className="teacher-home-classes">
          {classes.slice(0, 6).map(room => {
            const count = counts.get(room.id) ?? 0;
            return <li key={room.id}>
              <button className="teacher-home-class" onClick={() => navigate("classes", { classId: room.id })}>
                <span className="teacher-class-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m2 9 10-6 10 6-10 6-10-6ZM6 12v6c4 3 8 3 12 0v-6M22 9v8"/>
                  </svg>
                </span>
                <span>
                  <strong>{room.name}</strong>
                  <small>{room.subjectName}</small>
                  <small>{count} élève{count > 1 ? "s" : ""}</small>
                </span>
              </button>
            </li>;
          })}
        </ul>}
        <button className="text-link" onClick={() => navigate("notes")}>Saisir les notes</button>
      </section>
      <section className="aside-box">
        <div className="teacher-toolbar">
          <h2>Ressources de mes classes</h2>
          <button className="text-link" onClick={() => navigate("books")}>Bibliothèque</button>
        </div>
        <button className="btn" disabled={!classes.length}
          onClick={() => navigate("courses", { courseAction: "resource" })}>Ajouter une ressource</button>
      </section>
    </div>
  </>;
}

function TeacherClasses({ directory, initialClassId }) {
  // Fiches de classe et liste des élèves adaptées de madrassati-maak-amaly/web/school-teacher.js.
  const [selected, setSelected] = useState(initialClassId ?? null);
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
  const titleInput = useRef(null);
  const attachments = useRef(null);

  useEffect(() => {
    if (!editor.focus) return;
    const target = editor.focus === "resource" ? attachments.current : titleInput.current;
    target?.focus();
    target?.scrollIntoView({ block: "center" });
  }, [editor.focus]);

  async function submit(event) {
    event.preventDefault();
    if (generating) return;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      classId: room.id, subjectId: room.subject, parentId: chapter?.id ?? null, id: item?.id, title, content, quiz,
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
        <label>Titre<input ref={titleInput} required maxLength={150} value={title} onChange={event => setTitle(event.target.value)}/></label>
        {chapter && <label>Étape de déblocage<select name="group" defaultValue={editor.group}>
          {Array.from({length: groupCount}, (_, i) => <option key={i+1} value={i+1}>Étape {i+1}</option>)}
        </select></label>}
        <label>{chapter ? "Contenu du cours" : "Objectifs ou contenu du chapitre"}
          <textarea maxLength={10000} rows={5} value={content} onChange={event => setContent(event.target.value)}/>
        </label>
        {chapter && <fieldset ref={attachments} tabIndex={-1} className="teacher-attachments"><legend>Supports du cours · 40 Mo par fichier</legend>
          {resources.map(([kind, label, accept]) => <div key={kind}>
            <label>{label}<input type="file" name={kind} accept={accept}/></label>
            {item?.resources[kind] && <>
              <a href={item.resources[kind].url} target="_blank" rel="noreferrer">{item.resources[kind].name} ↗</a>
              <label className="teacher-checkbox"><input type="checkbox" name="remove" value={kind}/> Retirer ce support</label>
            </>}
          </div>)}
        </fieldset>}
        <QuizEditor quiz={quiz} onChange={setQuiz} onGenerating={setGenerating}
          generationContext={() => ({ classId:room.id, subjectId:room.subject, title, content:[content, chapterText].filter(Boolean).join("\n\n") })}/>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="teacher-toolbar">
        <button type="button" className="btn" disabled={busy} onClick={onClose}>Annuler</button>
        <button className="btn primary" disabled={busy || generating}>{busy ? "Enregistrement…" : "Enregistrer avec le quiz"}</button>
      </div>
    </form>
  </div>;
}

function CourseQuickAction({ action, chapters, onChoose, onClose }) {
  const addingCourse = action === "course";
  const hasLessons = chapters.some(chapter => chapter.lessons.length > 0);
  return <section className="aside-box teacher-quick-action">
    <div className="teacher-toolbar">
      <h2>{addingCourse ? "Ajouter un cours" : "Ajouter une ressource"}</h2>
      <button className="text-link" onClick={onClose}>Fermer</button>
    </div>
    {addingCourse && !chapters.length && <p>Créez d’abord un chapitre dans cette classe.</p>}
    {!addingCourse && !hasLessons && <p>Créez d’abord un cours dans cette classe.</p>}
    {(addingCourse ? chapters.length > 0 : hasLessons) && <form className="accountform" onSubmit={event => {
      event.preventDefault();
      onChoose(new FormData(event.currentTarget).get("target"));
    }}>
      <label htmlFor="teacher-quick-target">{addingCourse ? "Chapitre" : "Cours"}</label>
      <select id="teacher-quick-target" name="target" required defaultValue="">
        <option value="">{addingCourse ? "Choisir un chapitre" : "Choisir un cours"}</option>
        {addingCourse ? chapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)
          : chapters.filter(chapter => chapter.lessons.length).map(chapter => <optgroup key={chapter.id} label={chapter.title}>
            {chapter.lessons.map(lesson => <option key={lesson.id} value={lesson.id}>{lesson.title}</option>)}
          </optgroup>)}
      </select>
      <button className="btn primary">Continuer</button>
    </form>}
  </section>;
}

function CoursePlanner({ classes, initialAction }) {
  const keyOf = item => item.id + "/" + item.subject;
  const [scopeId, setScopeId] = useState(classes[0] ? keyOf(classes[0]) : "");
  const [quickAction, setQuickAction] = useState(initialAction);
  const [chapters, setChapters] = useState(null);
  const [openChapter, setOpenChapter] = useState(null);
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const room = classes.find(item => keyOf(item) === scopeId);
  useEffect(() => {
    if (!room) return;
    let active = true;
    api("teacher/path?" + new URLSearchParams({classId:room.id,subjectId:room.subject})).then(result => {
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
      const data = await api("teacher/path", { classId:room.id, subjectId:room.subject, ...payload });
      setChapters(data.chapters);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function editLesson(chapter, item, group, focus) {
    const lastGroup = Math.max(0, ...chapter.lessons.map(lesson => lesson.group));
    setEditor({ chapter, item, group, focus, groupCount: Math.min(99, lastGroup + 1) });
  }

  function startQuickAction(id) {
    const addingCourse = quickAction === "course";
    const chapter = chapters.find(item => addingCourse ? item.id === id : item.lessons.some(lesson => lesson.id === id));
    if (!chapter) return;
    const lesson = chapter.lessons.find(item => item.id === id);
    const nextGroup = Math.min(99, Math.max(0, ...chapter.lessons.map(item => item.group)) + 1);
    setOpenChapter(chapter.id);
    editLesson(chapter, lesson, lesson?.group ?? nextGroup, quickAction);
    setQuickAction(null);
  }

  if (!room) return <><h1>Cours</h1><p>Aucune classe ne vous est attribuée.</p></>;
  return <section className="course-detail teacher-planner">
    <div className="semester-hero teacher-section-title">
      <div><h1>Mes cours</h1>
      <p>Placez dans la même étape les cours qui peuvent être suivis en parallèle. L’étape suivante s’ouvre quand tous les cours de l’étape sont validés.</p></div>
    </div>
    <div className="teacher-toolbar">
      <label>Classe et matière <select value={scopeId} disabled={!!editor || busy} onChange={event => {
        if (scopeId === event.target.value) return;
        setChapters(null); setError(""); setOpenChapter(null); setScopeId(event.target.value);
      }}>{classes.map(item => <option key={keyOf(item)} value={keyOf(item)}>{item.name} · {item.subjectName}</option>)}</select></label>
      <button className="btn primary" disabled={!chapters || !!editor || busy} onClick={() => setEditor({})}>Ajouter un chapitre</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {!chapters && !error && <p role="status">Chargement du parcours…</p>}
    {quickAction && chapters && !editor && <CourseQuickAction action={quickAction} chapters={chapters}
      onChoose={startQuickAction} onClose={() => setQuickAction(null)}/>}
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
        classId:failure.classId, subjectId:failure.subjectId, stepId:failure.stepId, studentId:failure.studentId, failedAt:failure.failedAt, quiz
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
        <QuizEditor quiz={quiz} onChange={setQuiz} onGenerating={setGenerating} generationContext={() => ({classId:failure.classId,subjectId:failure.subjectId,title:failure.title,content})}/>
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
    const key = failure.classId + "/" + failure.subjectId + "/" + failure.stepId;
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
  const [destination, setDestination] = useState(null);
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
  function navigate(id, destination = null) {
    setDestination(destination);
    location.hash = id;
    setPage(id);
    window.scrollTo(0, 0);
  }

  return <>
    <WorkspaceHeader {...{pages, page, navigate}} brandIcon="/illustrations/amaly-star.svg">
      <AccountTools name={user.name} notifications={requests} role="Professeur"
        emptyMessage="Aucune demande d’aide pour le moment."
        notificationLabel={item => `Demande d’aide · ${item.studentName} · ${item.subjectName}`}
        onOpenNotification={item => {
          if (!item.seen) requests.mark(item.id);
          navigate("requests", { id: item.id });
        }}
        onLogout={onLogout} profile={() => setAccount(true)}/>
    </WorkspaceHeader>
    <main className="shell teacher-space">
      {page === "home" && <TeacherHome {...{user, directory, error, navigate}}/>}
      {page === "evaluations" && <Evaluations/>}
      {page === "books" && <Books teacher classes={directory?.classes ?? []}/>}
      {page === "notes" && <PublishGrade/>}
      {page === "requests" && <TeacherRequests inbox={requests} selection={destination}/>}
      {["courses", "classes"].includes(page) && (error ? <p role="alert">{error}</p>
        : !directory ? <p role="status">Chargement des classes…</p>
        : page === "courses" ? <CoursePlanner key={destination?.courseAction ?? "courses"}
          classes={directory.scopes} initialAction={destination?.courseAction}/>
          : <TeacherClasses key={destination?.classId ?? "classes"} directory={directory} initialClassId={destination?.classId}/>)}
    </main>
    {account && <Modal id="teacher-account" onClose={() => setAccount(false)}>
      <h2 id="teacher-account-title">{user.name}</h2><p>Professeur · {user.email}</p>
      {user.school.subjects.map(subject => <p key={subject.id}>{subject.name}</p>)}
    </Modal>}
  </>;
}
