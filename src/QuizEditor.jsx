import React, { useState } from "react";
import { api } from "./Auth";

const blank = () => ({ question: "", options: ["", "", ""], answer: 0 });
export const blankQuiz = () => Array.from({ length: 5 }, blank);

export default function QuizEditor({ quiz, onChange, generationContext, onGenerating }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function updateQuestion(index, patch) {
    onChange(quiz.map((item, i) => i === index ? { ...item, ...patch } : item));
  }

  async function generate() {
    const context = generationContext();
    setBusy(true);
    onGenerating(true);
    setError("");
    try {
      const data = await api("teacher/generate", context);
      onChange(data.quiz);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      onGenerating(false);
    }
  }

  return <section className="teacher-quiz">
    <div className="teacher-toolbar">
      <h3>Quiz obligatoire</h3>
      <button type="button" className="btn" onClick={generate} disabled={busy}
        aria-describedby="quiz-generation-context">{busy ? "Génération…" : "Générer avec Amal"}</button>
    </div>
    <p id="quiz-generation-context">Amal utilise le contenu pédagogique saisi. Relisez les questions et les réponses avant d’enregistrer.</p>
    {error && <p role="alert">{error}</p>}
    {quiz.map((item, index) => <fieldset className="quiz-editor-question" key={index} disabled={busy}>
      <legend>Question {index + 1}</legend>
      <label>Énoncé<input required maxLength={400} value={item.question}
        onChange={event => updateQuestion(index, { question: event.target.value })}/></label>
      {item.options.map((option, i) => <label key={i}>Choix {i + 1}
        <input required maxLength={250} value={option} onChange={event => updateQuestion(index, {
          options: item.options.map((value, j) => i === j ? event.target.value : value)
        })}/></label>)}
      <label>Bonne réponse<select value={item.answer} onChange={event => updateQuestion(index, { answer: Number(event.target.value) })}>
        {item.options.map((_, i) => <option key={i} value={i}>Choix {i + 1}</option>)}
      </select></label>
      <button type="button" className="text-link" disabled={quiz.length <= 3}
        onClick={() => onChange(quiz.filter((_, i) => i !== index))}>Retirer cette question</button>
    </fieldset>)}
    <button type="button" className="btn" disabled={busy || quiz.length >= 10}
      onClick={() => onChange([...quiz, blank()])}>Ajouter une question</button>
  </section>;
}
