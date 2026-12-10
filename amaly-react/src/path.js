export const chapters = [
  {id:"decouvrir",title:"Découvrir la matière", lessons:[
    {id:"observer",title:"Observer un exemple",text:"Choisis un exemple de ta matière. Décris ce que tu observes en deux phrases.",exercise:"Note deux éléments importants de ton exemple."},
    {id:"expliquer",title:"Expliquer avec ses mots",text:"Reprends ton exemple et explique une idée avec ton propre vocabulaire.",exercise:"Écris une phrase qui commence par « J’ai compris que… »."}]},
  {id:"pratiquer",title:"Mettre en pratique",lessons:[
    {id:"appliquer",title:"Essayer un nouvel exemple",text:"Choisis un autre exemple dans la même matière et applique ce que tu as appris.",exercise:"Compare les deux exemples. Quelle idée peux-tu réutiliser ?"}]}
];
export const lessons = chapters.flatMap(chapter => chapter.lessons);
export const quizThresholds = { lesson: 6, chapter: 9 };
export const pathSteps = chapters.flatMap(chapter => [
  ...chapter.lessons.map(lesson => ({ id: lesson.id, kind: "lesson", field: "completedLessons" })),
  { id: chapter.id, kind: "chapter", field: "completedChapters" }
]);

export function pathStepStates(tracking = {}) {
  let nextFound = false;
  return Object.fromEntries(pathSteps.map(({ id, field }) => {
    if (nextFound) return [id, "locked"];
    if (Array.isArray(tracking[field]) && tracking[field].includes(id)) return [id, "done"];
    nextFound = true;
    return [id, "current"];
  }));
}
