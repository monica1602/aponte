import { getDb } from "./db";
import { REVIEW_MIN_SHOW } from "./reviews";

export type EvolutionNumber = { key: string; label: string; value: string; note?: string };
export type EvolutionSeries = { key: string; label: string; color: string };
export type EvolutionMonth = { month: string; values: Record<string, number> };
export type EvolutionProject = {
  id: number; title: string; status: string; mine: boolean;
  tasksDone: number; tasksTotal: number; myDone: number; myTotal: number; deliveriesApproved: number;
};
export type EvolutionMentorship = { id: number; name: string; status: string; since: string; meetings: number; minutes: number; myRating: number | null };
export type EvolutionEvent = { id: number; title: string; starts_at: string; status: string; present: boolean; certificate: string | null };
export type EvolutionGoal = { id: number; title: string; status: string; due_on: string; project: string | null; stepsDone: number; stepsTotal: number };
export type MenteeEvolution = {
  numbers: EvolutionNumber[]; series: EvolutionSeries[]; months: EvolutionMonth[];
  projects: EvolutionProject[]; mentorships: EvolutionMentorship[]; events: EvolutionEvent[]; goals: EvolutionGoal[];
};

export const MENTEE_SERIES: EvolutionSeries[] = [
  { key: "encontros", label: "Encontros concluidos", color: "#f472b6" },
  { key: "presencas", label: "Presencas em eventos", color: "#7dd3fc" },
  { key: "tarefas", label: "Tarefas concluidas", color: "#34d399" },
  { key: "entregas", label: "Entregas aprovadas", color: "#a78bfa" },
  { key: "certificados", label: "Certificados", color: "#fbbf24" },
];

/** Ultimos 12 meses (AAAA-MM), do mais antigo ao atual. */
export function lastMonths(now = new Date(), count = 12): string[] {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) out.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
  return out;
}

export function monthlyCounts(series: Record<string, (string | null)[]>, months: string[]): EvolutionMonth[] {
  const keyed = Object.entries(series).map(([k, dates]) => [k, dates.map((d) => String(d ?? "").slice(0, 7))] as const);
  return months.map((month) => ({ month, values: Object.fromEntries(keyed.map(([k, ds]) => [k, ds.filter((d) => d === month).length])) }));
}

const num = (v: unknown) => Number(v ?? 0);
const hours = (min: number) => (min % 60 === 0 ? String(min / 60) : (Math.round((min / 60) * 10) / 10).toString().replace(".", ","));

/** Evolucao de um mentorado: so para a propria pessoa e para o admin. */
export async function menteeEvolution(userId: number, now = new Date()): Promise<MenteeEvolution> {
  const db = getDb();
  const u = userId;
  const dates = async (sql: string, ...args: number[]) => ((await db.prepare(sql).all(...args)) as { d: string | null }[]).map((r) => r.d);

  const series = {
    encontros: await dates(
      `SELECT mm.scheduled_at AS d FROM mentorship_meetings mm JOIN mentorships m ON m.id = mm.mentorship_id
       WHERE m.mentee_id = ? AND mm.status = 'completed'`, u),
    presencas: await dates("SELECT checked_in_at AS d FROM event_registrations WHERE user_id = ? AND status = 'approved' AND checked_in_at IS NOT NULL", u),
    tarefas: await dates("SELECT updated_at AS d FROM project_tasks WHERE assignee_id = ? AND status = 'done'", u),
    entregas: await dates("SELECT reviewed_at AS d FROM project_deliveries WHERE author_id = ? AND status = 'approved'", u),
    certificados: await dates("SELECT issued_at AS d FROM certificates WHERE user_id = ? AND revoked_at IS NULL", u),
  };

  const mentorships = ((await db.prepare(
    `SELECT m.id, u.name, m.status, m.created_at,
       (SELECT COUNT(*) FROM mentorship_meetings mm WHERE mm.mentorship_id = m.id AND mm.status = 'completed') AS meetings,
       (SELECT COALESCE(SUM(mm.duration_minutes), 0) FROM mentorship_meetings mm WHERE mm.mentorship_id = m.id AND mm.status = 'completed') AS minutes,
       (SELECT r.rating FROM reviews r WHERE r.kind = 'mentorship' AND r.mentorship_id = m.id AND r.author_id = m.mentee_id) AS my_rating
     FROM mentorships m JOIN users u ON u.id = m.mentor_id
     WHERE m.mentee_id = ? ORDER BY CASE m.status WHEN 'active' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, m.created_at DESC`
  ).all(u)) as { id: number; name: string; status: string; created_at: string; meetings: number; minutes: number; my_rating: number | null }[])
    .map((r) => ({ id: num(r.id), name: r.name, status: r.status, since: String(r.created_at).slice(0, 10), meetings: num(r.meetings), minutes: num(r.minutes), myRating: r.my_rating === null ? null : num(r.my_rating) }));

  const projects = ((await db.prepare(
    `SELECT p.id, p.title, p.status, CASE WHEN p.owner_id = ? THEN 1 ELSE 0 END AS mine,
       (SELECT COUNT(*) FROM project_tasks t WHERE t.project_id = p.id AND t.status = 'done') AS tasks_done,
       (SELECT COUNT(*) FROM project_tasks t WHERE t.project_id = p.id) AS tasks_total,
       (SELECT COUNT(*) FROM project_tasks t WHERE t.project_id = p.id AND t.assignee_id = ? AND t.status = 'done') AS my_done,
       (SELECT COUNT(*) FROM project_tasks t WHERE t.project_id = p.id AND t.assignee_id = ?) AS my_total,
       (SELECT COUNT(*) FROM project_deliveries d JOIN project_tasks t ON t.id = d.task_id WHERE t.project_id = p.id AND d.author_id = ? AND d.status = 'approved') AS deliveries
     FROM projects p
     WHERE p.owner_id = ? OR EXISTS (SELECT 1 FROM project_applications pa WHERE pa.project_id = p.id AND pa.user_id = ? AND pa.status = 'accepted')
     ORDER BY p.updated_at DESC, p.id DESC`
  ).all(u, u, u, u, u, u)) as Record<string, unknown>[])
    .map((r) => ({
      id: num(r.id), title: String(r.title), status: String(r.status), mine: num(r.mine) === 1,
      tasksDone: num(r.tasks_done), tasksTotal: num(r.tasks_total), myDone: num(r.my_done), myTotal: num(r.my_total), deliveriesApproved: num(r.deliveries),
    }));

  const events = ((await db.prepare(
    `SELECT e.id, e.title, e.starts_at, r.status, r.checked_in_at,
       (SELECT c.verification_code FROM certificates c WHERE c.user_id = r.user_id AND c.event_id = e.id AND c.revoked_at IS NULL) AS certificate
     FROM event_registrations r JOIN events e ON e.id = r.event_id
     WHERE r.user_id = ? AND r.status <> 'cancelled' ORDER BY e.starts_at DESC`
  ).all(u)) as { id: number; title: string; starts_at: string; status: string; checked_in_at: string | null; certificate: string | null }[])
    .map((r) => ({ id: num(r.id), title: r.title, starts_at: r.starts_at, status: r.status, present: r.status === "approved" && !!r.checked_in_at, certificate: r.certificate ?? null }));

  const goals = ((await db.prepare(
    `SELECT g.id, g.title, g.status, g.due_on, p.title AS project,
       (SELECT COUNT(*) FROM goal_steps s WHERE s.goal_id = g.id AND s.done = 1) AS steps_done,
       (SELECT COUNT(*) FROM goal_steps s WHERE s.goal_id = g.id) AS steps_total
     FROM learning_goals g LEFT JOIN projects p ON p.id = g.project_id
     WHERE g.mentee_id = ? ORDER BY g.status, g.created_at DESC`
  ).all(u)) as Record<string, unknown>[])
    .map((r) => ({ id: num(r.id), title: String(r.title), status: String(r.status), due_on: String(r.due_on ?? ""), project: r.project ? String(r.project) : null, stepsDone: num(r.steps_done), stepsTotal: num(r.steps_total) }));

  const rating = (await db.prepare(
    "SELECT COUNT(*) AS n, AVG(rating) AS avg FROM reviews WHERE kind = 'mentorship' AND subject_id = ? AND subject_role = 'mentee'"
  ).get(u)) as { n: number; avg: number | null };
  const ratingCount = num(rating.n);
  const minutes = mentorships.reduce((s, m) => s + m.minutes, 0);
  const stepsDone = goals.reduce((s, g) => s + g.stepsDone, 0);
  const stepsTotal = goals.reduce((s, g) => s + g.stepsTotal, 0);
  const myDone = projects.reduce((s, p) => s + p.myDone, 0);
  const myTotal = projects.reduce((s, p) => s + p.myTotal, 0);
  const confirmed = events.filter((e) => e.status === "approved").length;
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  const numbers: EvolutionNumber[] = [
    { key: "mentorias", label: "Mentorias ativas", value: String(mentorships.filter((m) => m.status === "active").length), note: count(mentorships.filter((m) => m.status === "completed").length, "concluida", "concluidas") },
    { key: "horas", label: "Horas de encontro", value: hours(minutes), note: count(series.encontros.length, "encontro concluido", "encontros concluidos") },
    { key: "metas", label: "Metas concluidas", value: `${goals.filter((g) => g.status === "concluida").length}/${goals.length}`, note: `${stepsDone}/${stepsTotal} etapas feitas` },
    { key: "projetos", label: "Projetos", value: String(projects.length), note: `${myDone}/${myTotal} tarefas suas feitas` },
    { key: "eventos", label: "Presencas em eventos", value: String(series.presencas.length), note: count(confirmed, "inscricao confirmada", "inscricoes confirmadas") },
    { key: "certificados", label: "Certificados", value: String(series.certificados.length) },
    {
      key: "nota", label: "Nota media dos mentores",
      value: ratingCount >= REVIEW_MIN_SHOW ? (Math.round(num(rating.avg) * 10) / 10).toString().replace(".", ",") : "—",
      note: ratingCount >= REVIEW_MIN_SHOW ? count(ratingCount, "avaliacao", "avaliacoes") : `Aparece a partir de ${REVIEW_MIN_SHOW} avaliacoes`,
    },
  ];

  return { numbers, series: MENTEE_SERIES, months: monthlyCounts(series, lastMonths(now)), projects, mentorships, events, goals };
}
