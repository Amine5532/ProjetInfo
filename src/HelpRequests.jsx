import React, { useEffect, useId, useRef, useState } from "react";
import { api } from "./Auth";
import "./help-requests.css";

const blankAvailability = id => ({ id, kind: "day", start: "", end: "" });
const calendarDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });
const formatDate = value => calendarDate.format(new Date(value + "T00:00:00Z"));

export function HelpRequestForm({ childId }) {
  const fieldId = useId();
  const [context, setContext] = useState(null);
  const [subject, setSubject] = useState("");
  const [slots, setSlots] = useState(() => [blankAvailability(0)]);
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const nextSlot = useRef(1);
  const submissionId = useRef(null);

  useEffect(() => {
    let active = true;
    api("help-requests" + (childId == null ? "" : "?childId=" + childId)).then(data => {
      if (active) setContext(data);
    }).catch(e => {
      if (active) setError(e.message);
    });
    return () => { active = false; };
  }, [childId]);

  function updateSlot(id, patch) {
    setSlots(current => current.map(slot => slot.id === id ? { ...slot, ...patch } : slot));
  }

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setBusy(true);
    try {
      submissionId.current ??= crypto.randomUUID();
      await api("help-requests", {
        submissionId: submissionId.current,
        childId,
        subject,
        description,
        availability: slots.map(({ kind, start, end }) => kind === "range" ? { kind, start, end } : { kind, start })
      });
      submissionId.current = null;
      setSubject("");
      setSlots([blankAvailability(nextSlot.current++)]);
      setDescription("");
      setMessage("Votre demande d’aide a été enregistrée.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="aside-box help-request">
    <h2>Demander de l’aide</h2>
    {context?.childName && <p>Pour {context.childName}</p>}
    {!context && !error && <p role="status">Chargement des matières…</p>}
    {context?.subjects.length === 0 && <p>Aucune matière n’est disponible pour votre enfant.</p>}
    {!!context?.subjects.length && <form className="accountform help-form" onSubmit={submit}>
      <div className="help-select">
        <label htmlFor={fieldId + "-subject"}>Matière</label>
        <select id={fieldId + "-subject"} required value={subject} disabled={busy} onChange={event => setSubject(event.target.value)}>
          <option value="">Choisir une matière</option>
          {context.subjects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </div>
      <fieldset className="help-availability" disabled={busy}>
        <legend>Disponibilités de l’élève</legend>
        {slots.map(({ id, kind, start, end }, index) => <fieldset className="help-slot" key={id}>
          <legend>Disponibilité {index + 1}</legend>
          <div className="help-select">
            <label htmlFor={fieldId + "-kind-" + id}>Type de disponibilité</label>
            <select id={fieldId + "-kind-" + id} value={kind} onChange={event => updateSlot(id, { kind: event.target.value })}>
              <option value="day">À la date</option>
              <option value="range">De… à…</option>
            </select>
          </div>
          <div className="help-dates">
            <label>{kind === "range" ? "De" : "À la date"}
              <input type="date" required value={start} onChange={event => updateSlot(id, { start: event.target.value })}/>
            </label>
            {kind === "range" && <label>À
              <input type="date" min={start || undefined} required value={end}
                onChange={event => updateSlot(id, { end: event.target.value })}/>
            </label>}
          </div>
          {slots.length > 1 && <button type="button" className="text-link"
            onClick={() => setSlots(current => current.filter(slot => slot.id !== id))}>
            Retirer cette disponibilité
          </button>}
        </fieldset>)}
        <button type="button" className="btn" onClick={() => {
          const slot = blankAvailability(nextSlot.current++);
          setSlots(current => [...current, slot]);
        }}>Ajouter une disponibilité</button>
      </fieldset>
      <label>Description
        <textarea rows={5} required maxLength={2000} value={description} disabled={busy}
          onChange={event => setDescription(event.target.value)}/>
      </label>
      <button className="btn primary" disabled={busy}>{busy ? "Envoi…" : "Envoyer la demande"}</button>
    </form>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

export function useHelpRequests() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [readError, setReadError] = useState("");
  const sequence = useRef(0);

  useEffect(() => {
    let active = true;
    async function load() {
      const current = ++sequence.current;
      try {
        const data = await api("help-requests");
        if (active && current === sequence.current) {
          setRows(data.rows);
          setError("");
        }
      } catch (e) {
        if (active && current === sequence.current) setError(e.message);
      }
    }
    load();
    const timer = setInterval(load, 15000);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, []);

  async function mark(id) {
    setReadError("");
    try {
      await api("help-requests/read", { id });
      ++sequence.current;
      setRows(items => items?.map(item => item.id === id ? { ...item, seen: true } : item));
    } catch (e) {
      setReadError(e.message);
    }
  }

  return { rows, error: readError || error, mark };
}

export function TeacherRequests({ inbox, selection }) {
  useEffect(() => {
    if (!selection) return;
    const item = document.getElementById("help-request-" + selection.id);
    item?.focus({ preventScroll: true });
    item?.scrollIntoView({ block: "center" });
  }, [selection]);

  return <section>
    <h1>Demandes d’aide</h1>
    {inbox.error && <p role="alert">{inbox.error}</p>}
    {!inbox.rows && !inbox.error && <p role="status">Chargement des demandes…</p>}
    {inbox.rows?.length === 0 && <p>Aucune demande d’aide pour vos classes.</p>}
    <div className="help-inbox">{inbox.rows?.map(request => <article className="aside-box help-card"
      key={request.id} id={"help-request-" + request.id} tabIndex={-1}>
      <p className="eyebrow">{request.className} · {request.subjectName}</p>
      <h2>{request.studentName}</h2>
      <p>Demande reçue le {new Date(request.createdAt).toLocaleDateString("fr-FR")}</p>
      <h3>Disponibilités</h3>
      <ul>{request.availability.map(({ kind, start, end }, index) => <li key={index}>
        {kind === "range" ? `Du ${formatDate(start)} au ${formatDate(end)}` : `Le ${formatDate(start)}`}
      </li>)}</ul>
      <h3>Description</h3>
      <p className="help-description">{request.description}</p>
      {!request.seen && <button className="text-link" onClick={() => inbox.mark(request.id)}>Marquer comme lue ✓</button>}
    </article>)}</div>
  </section>;
}
