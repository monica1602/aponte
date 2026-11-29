import { test, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ponte-evolution-"));
process.env.DATABASE_PATH = path.join(dir, "test.db");

let db, evo;
before(async () => {
  db = await import("../src/lib/db.ts");
  evo = await import("../src/lib/evolution.ts");
  await db.getDb().prepare("SELECT 1").get();
});

const run = async (sql, ...args) => Number((await db.getDb().prepare(sql).run(...args)).lastInsertRowid);
const newUser = (email, role) => run("INSERT INTO users (email, password_hash, name, role) VALUES (?,?,?,?)", email, "x", email.split("@")[0], role);
const num = (data, key) => data.numbers.find((n) => n.key === key);

test("lastMonths e monthlyCounts: 12 meses ate o atual, contando por mes", () => {
  const months = evo.lastMonths(new Date("2026-03-15T12:00:00Z"));
  assert.equal(months.length, 12);
  assert.equal(months[0], "2025-04");
  assert.equal(months[11], "2026-03");
  const counts = evo.monthlyCounts({ a: ["2026-03-01 10:00:00", "2026-03-20T09:00", "2026-02-02", null, "2024-01-01"] }, months);
  assert.equal(counts[11].values.a, 2);
  assert.equal(counts[10].values.a, 1);
  assert.equal(counts.reduce((s, m) => s + m.values.a, 0), 3);
});

test("mentorado sem dados: tudo zerado, sem erro", async () => {
  const id = await newUser("evo-vazio@x.test", "mentee");
  const d = await evo.menteeEvolution(id);
  assert.equal(d.projects.length + d.mentorships.length + d.events.length + d.goals.length, 0);
  assert.equal(num(d, "horas").value, "0");
  assert.equal(num(d, "metas").value, "0/0");
  assert.equal(num(d, "nota").value, "—");
  assert.ok(d.months.every((m) => Object.values(m.values).every((v) => v === 0)));
});

test("mentorado com atividade: numeros, projetos, mentorias, eventos, metas e meses so dele", async () => {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const ts = `${today} 10:00:00`;
  const me = await newUser("evo-me@x.test", "mentee");
  const other = await newUser("evo-outro@x.test", "mentee");
  const mentor = await newUser("evo-mentor@x.test", "mentor");
  const ms = await run("INSERT INTO mentorships (mentor_id, mentee_id, status) VALUES (?,?, 'active')", mentor, me);
  await run("INSERT INTO mentorships (mentor_id, mentee_id, status) VALUES (?,?, 'active')", mentor, other);
  await run("INSERT INTO mentorship_meetings (mentorship_id, scheduled_at, duration_minutes, status) VALUES (?,?,90,'completed')", ms, `${today}T10:00`);
  await run("INSERT INTO mentorship_meetings (mentorship_id, scheduled_at, duration_minutes, status) VALUES (?,?,60,'completed')", ms, `${today}T11:00`);
  await run("INSERT INTO mentorship_meetings (mentorship_id, scheduled_at, duration_minutes, status) VALUES (?,?,60,'scheduled')", ms, `${today}T12:00`);
  await run("INSERT INTO reviews (author_id, kind, mentorship_id, subject_id, subject_role, rating) VALUES (?, 'mentorship', ?, ?, 'mentor', 4)", me, ms, mentor);

  const own = await run("INSERT INTO projects (owner_id, kind, title) VALUES (?, 'educacional', 'Projeto Proprio')", me);
  const joined = await run("INSERT INTO projects (owner_id, kind, title) VALUES (?, 'educacional', 'Projeto do Mentor')", mentor);
  await run("INSERT INTO projects (owner_id, kind, title) VALUES (?, 'educacional', 'Projeto Alheio')", mentor);
  await run("INSERT INTO project_applications (project_id, user_id, status) VALUES (?,?, 'accepted')", joined, me);
  const t1 = await run("INSERT INTO project_tasks (project_id, assignee_id, title, status, updated_at) VALUES (?,?, 'T1', 'done', ?)", joined, me, ts);
  await run("INSERT INTO project_tasks (project_id, assignee_id, title, status) VALUES (?,?, 'T2', 'todo')", joined, me);
  await run("INSERT INTO project_tasks (project_id, assignee_id, title, status) VALUES (?,?, 'T3', 'done')", joined, other);
  await run("INSERT INTO project_deliveries (task_id, author_id, status, reviewed_at) VALUES (?,?, 'approved', ?)", t1, me, ts);

  const ev = await run("INSERT INTO events (owner_id, title, modality, starts_at, ends_at) VALUES (?, 'Evento Evo', 'online', ?, ?)", mentor, `${today}T09:00`, `${today}T10:00`);
  const ev2 = await run("INSERT INTO events (owner_id, title, modality, starts_at, ends_at) VALUES (?, 'Evento Cancelado', 'online', ?, ?)", mentor, `${today}T09:00`, `${today}T10:00`);
  await run("INSERT INTO event_registrations (event_id, user_id, status, lgpd_accepted_at, checked_in_at) VALUES (?,?, 'approved', ?, ?)", ev, me, ts, ts);
  await run("INSERT INTO event_registrations (event_id, user_id, status, lgpd_accepted_at) VALUES (?,?, 'cancelled', ?)", ev2, me, ts);
  await run("INSERT INTO certificates (user_id, event_id, title, verification_code, issued_at) VALUES (?,?, 'Cert', 'EVO-CERT-1', ?)", me, ev, ts);

  const g = await run("INSERT INTO learning_goals (mentee_id, project_id, title, status) VALUES (?,?, 'Meta 1', 'concluida')", me, own);
  await run("INSERT INTO learning_goals (mentee_id, title) VALUES (?, 'Meta 2')", me);
  await run("INSERT INTO goal_steps (goal_id, title, done) VALUES (?, 'E1', 1)", g);
  await run("INSERT INTO goal_steps (goal_id, title, done) VALUES (?, 'E2', 0)", g);

  const d = await evo.menteeEvolution(me, now);
  assert.equal(num(d, "mentorias").value, "1");
  assert.equal(num(d, "horas").value, "2,5");
  assert.match(num(d, "horas").note, /^2 encontros/);
  assert.equal(num(d, "metas").value, "1/2");
  assert.equal(num(d, "metas").note, "1/2 etapas feitas");
  assert.equal(num(d, "projetos").value, "2");
  assert.equal(num(d, "projetos").note, "1/2 tarefas suas feitas");
  assert.equal(num(d, "eventos").value, "1");
  assert.equal(num(d, "certificados").value, "1");

  assert.deepEqual(d.projects.map((p) => p.title).sort(), ["Projeto Proprio", "Projeto do Mentor"]);
  const pj = d.projects.find((p) => p.id === joined);
  assert.deepEqual([pj.mine, pj.tasksDone, pj.tasksTotal, pj.myDone, pj.myTotal, pj.deliveriesApproved], [false, 2, 3, 1, 2, 1]);
  assert.equal(d.projects.find((p) => p.id === own).mine, true);

  assert.equal(d.mentorships.length, 1);
  assert.deepEqual([d.mentorships[0].meetings, d.mentorships[0].minutes, d.mentorships[0].myRating], [2, 150, 4]);
  assert.deepEqual(d.events.map((e) => [e.title, e.present, e.certificate]), [["Evento Evo", true, "EVO-CERT-1"]]);
  assert.deepEqual(d.goals.map((x) => [x.title, x.stepsDone, x.stepsTotal, x.project]).sort(), [["Meta 1", 1, 2, "Projeto Proprio"], ["Meta 2", 0, 0, null]]);

  const cur = d.months.at(-1).values;
  assert.deepEqual(cur, { encontros: 2, presencas: 1, tarefas: 1, entregas: 1, certificados: 1 });
});

test("nota media dos mentores so aparece a partir de 3 avaliacoes", async () => {
  const me = await newUser("evo-nota@x.test", "mentee");
  for (let i = 0; i < 3; i++) {
    const m = await newUser(`evo-nota-m${i}@x.test`, "mentor");
    const ms = await run("INSERT INTO mentorships (mentor_id, mentee_id, status) VALUES (?,?, 'completed')", m, me);
    await run("INSERT INTO reviews (author_id, kind, mentorship_id, subject_id, subject_role, rating) VALUES (?, 'mentorship', ?, ?, 'mentee', ?)", m, ms, me, 4 + (i === 0 ? 1 : 0));
    if (i === 1) assert.equal(num(await evo.menteeEvolution(me), "nota").value, "—");
  }
  const n = num(await evo.menteeEvolution(me), "nota");
  assert.equal(n.value, "4,3");
  assert.equal(n.note, "3 avaliacoes");
});
