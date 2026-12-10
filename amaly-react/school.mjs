import {subjects} from './src/curriculum.js';
export function school(db){
 db.exec(`CREATE TABLE IF NOT EXISTS classrooms(id INTEGER PRIMARY KEY,name TEXT UNIQUE COLLATE NOCASE,level INTEGER,items TEXT);
 CREATE TABLE IF NOT EXISTS extra_subjects(id INTEGER PRIMARY KEY,name TEXT UNIQUE COLLATE NOCASE);
 CREATE TABLE IF NOT EXISTS links(uid INTEGER PRIMARY KEY,info TEXT,active INTEGER);
 CREATE TABLE IF NOT EXISTS primary_weights(level INTEGER NOT NULL,subject TEXT NOT NULL,weight REAL NOT NULL,
  PRIMARY KEY(level,subject));`);
 const rooms=()=>db.prepare('SELECT * FROM classrooms ORDER BY level,name').all().map(c=>({...c,items:JSON.parse(c.items)}));
 const catalog=()=>[...subjects,...db.prepare('SELECT * FROM extra_subjects').all().map(x=>({id:'extra'+x.id,name:x.name,color:'#e4d7fa'}))];
 function info(id){
  const row=db.prepare('SELECT * FROM links WHERE uid=?').get(id);
  return row?{...JSON.parse(row.info),active:!!row.active}:{active:true};
 }
 const room=id=>rooms().find(c=>c.id===info(id).classId);
 function context(u){
  const c=room(u.id),a=info(u.id);
  return {level:c?c.name+' · '+c.level+(c.level===1?'re':'e')+' année primaire':'CE2 · 3e année primaire',subjects:catalog().filter(s=>c?c.items.includes(s.id):u.role==='teacher'&&a.subject?s.id===a.subject:u.role==='admin'||subjects.includes(s)&&s.id!=='social')};
 }
 function childrenOf(parentId){
  const details=info(parentId);
  const ids=Array.isArray(details.children)?details.children:[details.child];
  const student=db.prepare("SELECT id,name,role,profile FROM users WHERE id=? AND role='student'");
  return [...new Set(ids)].filter(Number.isInteger).map(id=>student.get(id)).filter(Boolean);
 }
 function validate(role,b){
  const classId=Number(b.classId),classes=[...new Set((b.classes||[]).map(Number))],subject=b.subject;
  if(role==='student'&&rooms().some(c=>c.id===classId))return {classId};
  if(role==='parent'){
   const children=[...new Set((Array.isArray(b.children)?b.children:[b.child]).map(Number))];
   const student=db.prepare("SELECT id FROM users WHERE id=? AND role='student'");
   if(children.length&&children.every(id=>Number.isInteger(id)&&student.get(id)))return {children};
  }
  if(role==='teacher'&&classes.length&&classes.every(id=>rooms().some(c=>c.id===id&&c.items.includes(subject))))return {classes,subject};
  if(role==='admin')return {};
  throw Error('Vérifie les affectations du compte.');
 }
 function save(id,data,active){db.prepare('INSERT OR REPLACE INTO links VALUES(?,?,?)').run(id,JSON.stringify(data),Number(active))}
 function admin(b){
  const users=db.prepare('SELECT id,name,email,role FROM users ORDER BY name').all().map(u=>({...u,...info(u.id)}));
  const name=String(b.name||'').trim();
  if(b.action==='coefficients'){
   const level=Number(b.level);
   const entries=Object.entries(b.weights||{});
   const keys=catalog().map(item=>item.id);
   if(![1,2,3,4,5,6].includes(level)||entries.some(([id,weight])=>
    !keys.includes(id)||!Number.isFinite(weight)||weight<0))throw Error('Vérifie les coefficients de ce niveau.');
   const insert=db.prepare('INSERT INTO primary_weights VALUES(?,?,?)');
   db.exec('BEGIN');
   try{
    db.prepare('DELETE FROM primary_weights WHERE level=?').run(level);
    for(const [id,weight] of entries)insert.run(level,id,weight);
    db.exec('COMMIT');
   }catch(error){db.exec('ROLLBACK');throw error;}
  }else if(b.action==='subject'){
   if(!name||name.length>55||catalog().some(s=>s.name.localeCompare(name,'fr',{sensitivity:'base'})===0))throw Error('Nom de matière vide ou déjà utilisé.');
   db.prepare('INSERT INTO extra_subjects(name) VALUES(?)').run(name);
  }else if(b.action==='room'){
   const items=[...new Set(b.items)],level=Number(b.level);
   if(!name||name.length>45||![1,2,3,4,5,6].includes(level)||!items.length||items.some(k=>!catalog().some(s=>s.id===k)))throw Error('Indique une classe, son niveau et au moins une matière.');
   if(rooms().some(c=>c.id!==b.id&&c.name.toLowerCase()===name.toLowerCase()))throw Error('Cette classe existe déjà.');
   if(b.id){
    if(users.some(u=>u.classes?.includes(b.id)&&!items.includes(u.subject)))throw Error('Réaffecte d’abord le professeur de la matière retirée.');
    db.prepare('UPDATE classrooms SET name=?,level=?,items=? WHERE id=?').run(name,level,JSON.stringify(items),b.id);
   }else db.prepare('INSERT INTO classrooms(name,level,items) VALUES(?,?,?)').run(name,level,JSON.stringify(items));
  }else if(b.action==='edit'){
   const target=users.find(u=>u.id===b.id&&u.role!=='admin');
   if(!target)throw Error('Compte introuvable.');
   const data=validate(target.role,b);
   save(target.id,data,!b.pending);
   if(b.pending)db.prepare('DELETE FROM sessions WHERE user_id=?').run(target.id);
  }
  return {users,rooms:rooms(),subjects:catalog(),weights:db.prepare("SELECT level,subject,weight FROM primary_weights").all()};
 }
 return {info,room,rooms,context,childrenOf,validate,save,admin,canTeach:(u,id)=>u.role==='admin'||!!info(u.id).classes?.includes(info(id).classId)};
}
