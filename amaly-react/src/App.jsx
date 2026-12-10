import {GradeAccountTools,Grades,useGrades} from "./Grades";
import Books from "./Books";
import WorkspaceHeader from "./WorkspaceHeader";
import { api } from "./Auth";
import React, { useEffect, useRef, useState } from "react";
import { assignment, studentSubjects } from "./curriculum";
import { Courses } from "./courses";
import { Home, Library, Planning } from "./pages";
import { LessonDialog, ChatDialog, ProfileDialog } from "./components";
const defaults = { name: "Yasmine", energy: "normal", progress: 1, level: assignment.level, days: [0, 0, 1], completed: [], lastCourse: null, courseTracking: {} };
function readProfile(storage) {
  try {
    storage ??= window.localStorage;
    const value = JSON.parse(storage.getItem("amaly-react-v1") || storage.getItem("amaly-demo") || "{}") || {};
    return {
      name: typeof value.name === "string" && value.name.trim() ? value.name.slice(0, 25) : defaults.name,
      energy: ["normal", "soft", "pause"].includes(value.energy) ? value.energy : defaults.energy,
      progress: [1, 2, 3].includes(value.progress) ? value.progress : 1,
      level: assignment.level,
      lastCourse: studentSubjects.some(subject => subject.id === value.lastCourse) ? value.lastCourse : null,
      courseTracking: Object.fromEntries(studentSubjects.map(subject => {
        const saved = value.courseTracking?.[subject.id];
        return [subject.id, {
          completedLessons: Array.isArray(saved?.completedLessons) ? saved.completedLessons.filter(id => typeof id === "string") : [],
          completedChapters: Array.isArray(saved?.completedChapters) ? saved.completedChapters.filter(id => typeof id === "string") : [],
          tab: ["pdf", "video", "exercises"].includes(saved?.tab) ? saved.tab : "pdf",
          completedResources: Array.isArray(saved?.completedResources) ? saved.completedResources.filter(id => typeof id === "string") : []
        }];
      })),
      days: Array.isArray(value.days) && value.days.length === 3 && value.days.every((d) => Number.isInteger(d) && d >= 0) ? value.days : [...defaults.days],
      completed: Array.isArray(value.completed) ? value.completed.filter((x) => ["moon", "pizza", "lighthouse"].includes(x)) : []
    };
  } catch {
    return { ...defaults, days: [...defaults.days] };
  }
}
function useProfile(initialProfile) {
  const [profile, setProfile] = useState(() => readProfile({getItem: () => JSON.stringify(initialProfile)}));
  const previous=useRef(profile),queue=useRef(Promise.resolve());
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    if(previous.current===profile)return;
    previous.current=profile;
    queue.current=queue.current.then(async()=>{
      try{
        const res=await fetch("/api/profile",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(profile),keepalive:true});
        setStorageError(!res.ok);
      }catch{setStorageError(true)}
    });
  }, [profile]);
  return [profile, setProfile, storageError];
}
const pages = ["grades","books","home", "courses", "library", "planning"];
function currentPage() {
  const name = location.hash.slice(1);
  return pages.includes(name) ? name : "home";
}
export default function App({ initialProfile, onLogout }) {
  const [profile, setProfile, storageError] = useProfile(initialProfile);
  const grades=useGrades();
  const [page, setPage] = useState(currentPage);
  const [paths, setPaths] = useState(null);
  const [pathError, setPathError] = useState("");
  useEffect(() => {
    let active = true;
    let request = 0;
    async function load() {
      const revision = ++request;
      try {
        const data = await api("student-paths");
        if (active && revision === request) {
          setPaths(data.paths);
          setPathError("");
        }
      } catch (error) {
        if (active && revision === request) setPathError(error.message);
      }
    }
    load();
    window.addEventListener("focus", load);
    return () => { active = false; window.removeEventListener("focus", load); };
  }, [page === "courses"]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [filter, setFilter] = useState("Tout");
  const [kind, setKind] = useState("all");
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");
  const timer = useRef(null);
  const [messages, setMessages] = useState([{ role: "assistant", text: "Bonjour ! Qu’aimerais-tu comprendre aujourd’hui ?" }]);
  useEffect(() => {
    const change = () => setPage(currentPage());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  function toast(message) {
    setNotice(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(""), 4e3);
  }
  function navigate(next) {
    setSelectedCourse(null);
    location.hash = next;
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function selectCourse(id) {
    setSelectedCourse(id);
    if (id) setProfile(p => ({ ...p, lastCourse: id }));
  }
  function resumeCourse(id) {
    navigate("courses");
    selectCourse(id);
  }
  function updateCourseTracking(id, tracking) {
    setProfile(p => ({
      ...p,
      courseTracking: { ...p.courseTracking, [id]: { ...p.courseTracking[id], ...tracking } }
    }));
  }
  function chooseKind(value) {
    setKind(value);
    setFilter("Tout");
    navigate("library");
  }
  function chooseEnergy(energy) {
    setProfile((p) => ({ ...p, energy, days: energy === "pause" ? p.days.map((d) => Math.max(1, d)) : p.days }));
    toast(energy === "pause" ? "C’est noté. Tes activités t’attendent à partir de demain." : energy === "soft" ? "On commence doucement : une découverte de 5 minutes." : "À toi de choisir ce qui te plaît !");
  }
  function complete(id) {
    setProfile((p) => ({ ...p, completed: [.../* @__PURE__ */ new Set([...p.completed, id])] }));
  }
  const onOpen = (id) => setModal({ type: "lesson", id });
  const catalog = { filter, kind, energy: profile.energy, onFilter: (value) => {
    setFilter(value);
    setKind("all");
  }, onOpen };
  return <><WorkspaceHeader page={page}
    pages={[["home", "Accueil"], ["courses", "Mes cours"], ["library", "Explorer"], ["planning", "Mon planning"], ["grades", "Mes notes"]]}
    navigate={id => id === "library" ? chooseKind("all") : navigate(id)}>
    <GradeAccountTools name={initialProfile.name} grades={grades} navigate={navigate} onLogout={onLogout} profile={()=>setModal({type:"profile"})}/>
  </WorkspaceHeader>
 <main className="shell"><div className="topline"><span>Un petit pas aujourd’hui, plein de possibles demain.</span><span className="assigned-level"><b>{assignment.level}</b><small>Niveau attribué par l’école</small></span></div>
 {storageError && <p className="notice" role="alert">Sauvegarde impossible. Vérifie ta connexion au site avant de quitter.</p>}
 {page === "home" ? <Home paths={paths} onResumeCourse={resumeCourse} profile={profile} catalog={catalog} onNavigate={navigate} onKind={chooseKind} onEnergy={chooseEnergy} onOpen={onOpen} onChat={() => setModal({ type: "chat" })} /> : page === "courses" ? <Courses paths={paths} pathError={pathError} profile={profile} selectedId={selectedCourse} onSelect={selectCourse} onQuizPassed={updateCourseTracking} /> : page === "library" ? <Library catalog={catalog} onNavigate={navigate} /> : page === "books" ? <Books onNavigate={navigate} /> : page==="grades" ? <Grades grades={grades}/> : <Planning profile={profile} onOpen={onOpen} onPostpone={(index) => {
    setProfile((p) => ({ ...p, days: p.days.map((d, i) => i === index ? d + 1 : d) }));
    toast("Activité reportée. Ton avancée est conservée.");
  }} onReset={() => {
    setProfile((p) => ({ ...p, days: [0, 0, 1] }));
    toast("Planning de démonstration rétabli.");
  }} />}</main>
 <section className="bottom-banner"><div className="shell"><div><span className="eyebrow">UNE INTERRUPTION ? AUCUN SOUCI.</span><h2>Pause aujourd’hui. Suite quand tu veux.</h2><p>Ton apprentissage peut s’adapter. Tes découvertes t’attendent.</p></div><div className="promise"><span>♡</span><div>Ton avancée reste dans ton espace.<br />Pas de course, pas de retard à rattraper.<br />Juste le plaisir de retrouver le fil.</div></div></div></section>
 <footer><div className="shell"><span className="brand">✳ AMALY</span><span>Grandir, apprendre, espérer. Ensemble.</span><span>Prototype solidaire · Maroc<br />Contenus pédagogiques à valider</span></div></footer>
 {modal?.type === "lesson" && <LessonDialog key={modal.id} id={modal.id} profile={profile} onProgress={(progress) => setProfile((p) => ({ ...p, progress: Math.max(p.progress, progress) }))} onComplete={complete} onClose={() => setModal(null)} />}
 {modal?.type === "chat" && <ChatDialog messages={messages} setMessages={setMessages} onClose={() => setModal(null)} />}
 {modal?.type === "profile" && <ProfileDialog onLogout={onLogout} name={profile.name} onSave={(name) => {
    setProfile((p) => ({ ...p, name }));
    setModal(null);
    toast("Ton espace est prêt !");
  }} onClose={() => setModal(null)} />}
 <div id="toast" className="toast" style={{ display: notice ? "block" : "none" }} role="status">{notice}</div></>;
}
