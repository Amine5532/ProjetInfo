function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function normalizeAvailability(availability) {
  if (!Array.isArray(availability) || !availability.length) return null;
  const slots = [];
  for (const slot of availability) {
    if (!validDate(slot?.start)) return null;
    if (slot.kind === 'day') slots.push({ kind: 'day', start: slot.start });
    else if (slot.kind === 'range' && validDate(slot.end) && slot.end >= slot.start) {
      slots.push({ kind: 'range', start: slot.start, end: slot.end });
    } else return null;
  }
  return slots.sort((first, second) => first.start.localeCompare(second.start));
}

export function helpRequests(db, school) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS help_requests (
      id INTEGER PRIMARY KEY,
      parent_id INTEGER NOT NULL,
      submission_id TEXT NOT NULL,
      student_id INTEGER NOT NULL,
      class_id INTEGER NOT NULL,
      subject TEXT NOT NULL,
      availability TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      UNIQUE(parent_id, submission_id)
    );
    CREATE INDEX IF NOT EXISTS help_requests_by_class_and_subject ON help_requests(class_id, subject);
    CREATE TABLE IF NOT EXISTS help_request_reads (
      request_id INTEGER NOT NULL,
      teacher_id INTEGER NOT NULL,
      PRIMARY KEY(request_id, teacher_id)
    );
  `);

  const scope = 'r.subject=? AND r.class_id IN (SELECT value FROM json_each(?))';
  const insertRequest = db.prepare(`
    INSERT INTO help_requests (parent_id,submission_id,student_id,class_id,subject,availability,description,created_at)
    VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(parent_id,submission_id) DO NOTHING
  `);
  const teacherRequests = db.prepare(`
    SELECT r.id,r.availability,r.description,r.created_at AS createdAt,c.name AS className,
      u.name AS studentName,(read.request_id IS NOT NULL) AS seen
    FROM help_requests r JOIN classrooms c ON c.id=r.class_id JOIN users u ON u.id=r.student_id
    LEFT JOIN help_request_reads read ON read.request_id=r.id AND read.teacher_id=?
    WHERE ${scope} ORDER BY r.created_at DESC,r.id DESC
  `);
  const teacherRequest = db.prepare('SELECT r.id FROM help_requests r WHERE r.id=? AND ' + scope);
  const markRead = db.prepare('INSERT OR IGNORE INTO help_request_reads (request_id,teacher_id) VALUES (?,?)');

  return function handle({ user, route, req, send, body }) {
    if (route === '/api/help-requests' && user.role === 'parent') {
      const children = school.childrenOf(user.id);
      const params = new URLSearchParams(req.url.split('?')[1]);
      const requested = req.method === 'GET' ? params.get('childId') : body?.childId;
      const child = requested == null ? children[0] : children.find(item => item.id === Number(requested));
      if (requested != null && !child) return send(404, { error: 'Élève introuvable.' });
      const room = child && school.room(child.id);
      const subjects = room ? school.context(child).subjects.map(({ id, name }) => ({ id, name })) : [];
      if (req.method === 'GET') return send(200, { childName: child?.name ?? null, subjects });
      if (req.method !== 'POST') return send(405, { error: 'Méthode refusée.' });
      if (!room) return send(409, { error: 'Aucune classe n’est attribuée à votre enfant.' });
      if (!subjects.some(({ id }) => id === body?.subject)) {
        return send(400, { error: 'Choisissez une matière de la classe de votre enfant.' });
      }
      const availability = normalizeAvailability(body.availability);
      if (!availability) return send(400, { error: 'Indiquez des dates valides et vérifiez l’ordre des dates de chaque période.' });
      const description = typeof body.description === 'string' ? body.description.trim() : '';
      if (!description || description.length > 2000) {
        return send(400, { error: 'La description doit contenir entre 1 et 2 000 caractères.' });
      }
      if (typeof body.submissionId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(body.submissionId)) {
        return send(400, { error: 'Identifiant de demande invalide.' });
      }
      insertRequest.run(user.id, body.submissionId, child.id, room.id, body.subject,
        JSON.stringify(availability), description, Date.now());
      return send(201, { ok: true });
    }

    if (user.role !== 'teacher') return send(403, { error: 'Accès réservé aux parents et aux professeurs concernés.' });
    const assignment = school.info(user.id);
    const subject = school.context(user).subjects.find(({ id }) => id === assignment.subject);
    const classroomIds = school.rooms().filter(room => assignment.classes?.includes(room.id) && room.items.includes(subject?.id))
      .map(({ id }) => id);
    const args = [subject?.id ?? '', JSON.stringify(classroomIds)];
    if (route === '/api/help-requests' && req.method === 'GET') {
      const rows = teacherRequests.all(user.id, ...args).map(row => ({
        ...row, subjectName: subject.name, availability: JSON.parse(row.availability)
      }));
      return send(200, { rows });
    }
    if (route === '/api/help-requests/read' && req.method === 'POST') {
      if (!Number.isInteger(body?.id) || !teacherRequest.get(body.id, ...args)) {
        return send(404, { error: 'Demande introuvable.' });
      }
      markRead.run(body.id, user.id);
      return send(200, { ok: true });
    }
    return send(405, { error: 'Méthode refusée.' });
  };
}
