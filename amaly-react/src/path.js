export const chapters = [
  {title:"Découvrir la matière", lessons:[
    {id:"observer",title:"Observer un exemple",text:"Choisis un exemple de ta matière. Décris ce que tu observes en deux phrases.",exercise:"Note deux éléments importants de ton exemple."},
    {id:"expliquer",title:"Expliquer avec ses mots",text:"Reprends ton exemple et explique une idée avec ton propre vocabulaire.",exercise:"Écris une phrase qui commence par « J’ai compris que… »."}]},
  {title:"Mettre en pratique",lessons:[
    {id:"appliquer",title:"Essayer un nouvel exemple",text:"Choisis un autre exemple dans la même matière et applique ce que tu as appris.",exercise:"Compare les deux exemples. Quelle idée peux-tu réutiliser ?"}]}
];
export const lessons = chapters.flatMap(chapter => chapter.lessons);
export function nextLesson(done = []) { return lessons.find(lesson => !done.includes(lesson.id)); }
