export const chapters = [
  {id:"decouvrir",title:"Découvrir la matière", lessons:[
    {id:"observer",title:"Observer un exemple",text:"Choisis un exemple de ta matière. Décris ce que tu observes en deux phrases.",exercise:"Note deux éléments importants de ton exemple."},
    {id:"expliquer",title:"Expliquer avec ses mots",text:"Reprends ton exemple et explique une idée avec ton propre vocabulaire.",exercise:"Écris une phrase qui commence par « J’ai compris que… »."}]},
  {id:"pratiquer",title:"Mettre en pratique",lessons:[
    {id:"appliquer",title:"Essayer un nouvel exemple",text:"Choisis un autre exemple dans la même matière et applique ce que tu as appris.",exercise:"Compare les deux exemples. Quelle idée peux-tu réutiliser ?"}]}
];
export const lessons = chapters.flatMap(chapter => chapter.lessons);
export const quizThresholds = { lesson: 6, chapter: 9 };
export function stepsFor(curriculum) {
  return curriculum.flatMap(chapter => [
    ...chapter.lessons.map(lesson => ({ ...lesson, kind: "lesson", field: "completedLessons" })),
    { id: chapter.id, title: chapter.title, kind: "chapter", field: "completedChapters" }
  ]);
}

export function pathStepStates(tracking = {}, curriculum = chapters) {
  const lessonsDone = new Set(Array.isArray(tracking.completedLessons) ? tracking.completedLessons : []);
  const chaptersDone = new Set(Array.isArray(tracking.completedChapters) ? tracking.completedChapters : []);
  const states = {};
  let chapterOpen = true;
  for (const chapter of curriculum) {
    const firstIncomplete = chapter.lessons.find(lesson => !lessonsDone.has(lesson.id));
    const unlockedGroup = firstIncomplete
      ? firstIncomplete.group ?? chapter.lessons.indexOf(firstIncomplete) + 1
      : null;
    chapter.lessons.forEach((lesson, i) => {
      const group = lesson.group ?? i + 1;
      states[lesson.id] = !chapterOpen ? "locked" : lessonsDone.has(lesson.id) ? "done"
        : group === unlockedGroup ? "current" : "locked";
    });
    states[chapter.id] = !chapterOpen || firstIncomplete ? "locked"
      : chaptersDone.has(chapter.id) ? "done" : "current";
    chapterOpen = states[chapter.id] === "done";
  }
  return states;
}
