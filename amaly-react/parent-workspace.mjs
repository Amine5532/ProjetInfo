import { pathStepStates } from './src/path.js';

const day = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Africa/Casablanca', year:'numeric', month:'2-digit', day:'2-digit'
});
function schoolWeek(now = Date.now()) {
  const start = new Date(day.format(new Date(now))+'T00:00:00Z');
  start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate()+6);
  return { start:start.toISOString().slice(0,10), end:end.toISOString().slice(0,10) };
}

export function parentWorkspace(db, school, studentPath) {
  db.exec(`CREATE TABLE IF NOT EXISTS primary_reports (
    student INTEGER NOT NULL, class_id INTEGER NOT NULL, level INTEGER NOT NULL,
    issued INTEGER NOT NULL, report TEXT NOT NULL, PRIMARY KEY(student,class_id,level)
  )`);
  // Les échecs enregistrés avant le suivi des notes peuvent encore être affichés.
  const failures = db.prepare(`
    SELECT subject,step_id,score,0 AS passed,failed_at AS takenAt FROM teaching_failures
    WHERE student=? AND class_id=?
  `);
  const results = db.prepare(`
    SELECT subject,step_id,score,passed,taken_at AS takenAt FROM quiz_results
    WHERE student=? AND class_id=? ORDER BY id
  `);
  const grades = db.prepare('SELECT id,subject,title,score,feedback,created FROM school_grades WHERE student=? ORDER BY created DESC,id DESC');
  const weights = db.prepare('SELECT subject,weight FROM primary_weights WHERE level=?');
  const reports = db.prepare('SELECT issued,report FROM primary_reports WHERE student=? ORDER BY issued DESC');
  const saveReport = db.prepare('INSERT OR IGNORE INTO primary_reports VALUES (?,?,?,?,?)');

  function overview(student) {
    const room = school.room(student.id);
    const subjects = room ? school.context(student).subjects : [];
    const classId = room?.id ?? 0;
    const profile = JSON.parse(student.profile) || {};
    const index = new Map();
    for (const row of [...failures.all(student.id,classId),...results.all(student.id,classId)]) {
      index.set(row.subject+'/'+row.step_id, { score:row.score, passed:!!row.passed, takenAt:row.takenAt });
    }
    const week = schoolWeek();
    const plans = subjects.map(({id,name}) => {
      const { published, path } = studentPath(student,id);
      const tracking = profile.courseTracking?.[id] ?? {};
      const states = pathStepStates(tracking,path);
      const complete = {
        lesson:new Set(Array.isArray(tracking.completedLessons)?tracking.completedLessons:[]),
        chapter:new Set(Array.isArray(tracking.completedChapters)?tracking.completedChapters:[])
      };
      function step(item,kind) {
        const result = index.get(id+'/'+item.id) ?? null;
        const done = complete[kind].has(item.id);
        const takenDay = result?.takenAt && day.format(new Date(result.takenAt));
        return {
          id:item.id,title:item.title,kind,done,state:states[item.id],result,
          doneThisWeek:!!(done && result?.passed && takenDay>=week.start && takenDay<=week.end)
        };
      }
      return { id,name,published:!!published.length,
        chapters:path.map(chapter=>({...step(chapter,'chapter'),lessons:chapter.lessons.map(lesson=>step(lesson,'lesson'))})) };
    });
    const levels = new Map(weights.all(room?.level ?? 0).map(row=>[row.subject,row.weight]));
    const marks = plans.map(plan => {
      const units = plan.published ? plan.chapters.flatMap(chapter=>[...chapter.lessons,chapter]) : [];
      const scores = units.flatMap(unit=>unit.result?.passed ? [unit.result.score] : []);
      return {
        id:plan.id,name:plan.name,total:units.length,done:units.filter(unit=>unit.done).length,
        coefficient:levels.get(plan.id) ?? null,
        score:units.length && scores.length === units.length ? scores.reduce((sum,score)=>sum+score,0)/scores.length : null
      };
    });
    const complete = marks.length>0 && marks.every(mark=>mark.total>0 && mark.done===mark.total);
    const missingWeights = marks.some(mark=>mark.coefficient===null);
    const coefficientTotal = marks.reduce((sum,mark)=>sum+(mark.coefficient ?? 0),0);
    const missingScores = marks.some(mark=>mark.score===null);
    const report = {
      level:room?.level??null, classroom:room?.name??null, marks, complete, missingWeights, missingScores,
      average:complete && !missingWeights && !missingScores && coefficientTotal>0
        ? marks.reduce((sum,mark)=>sum+mark.score*mark.coefficient,0)/coefficientTotal : null
    };
    if (report.average !== null) saveReport.run(student.id,room.id,room.level,Date.now(),JSON.stringify(report));
    const history = reports.all(student.id).map(row=>({...JSON.parse(row.report),issued:row.issued}));
    return { plans,week,report,history,publishedGrades:grades.all(student.id).filter(row=>subjects.some(item=>item.id===row.subject)) };
  }

  function handle({user, req, send}) {
    if(user.role!=='parent')return send(403,{error:'Accès réservé aux parents.'});
    if(req.method!=='GET')return send(405,{error:'Méthode refusée.'});
    const children = school.childrenOf(user.id);
    const params = new URLSearchParams(req.url.split('?')[1]);
    const requested = params.get('childId');
    const selected = requested===null ? children[0] : children.find(child=>child.id===Number(requested));
    if(requested!==null&&!selected)return send(404,{error:'Élève introuvable.'});
    return send(200,{
      children:children.map(({id,name})=>({id,name,classroom:school.room(id)?.name??null})),
      childId:selected?.id??null,
      overview:selected?overview(selected):null
    });
  }

  return { handle, record:overview };
}
