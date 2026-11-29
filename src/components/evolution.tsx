import Link from "next/link";
import type { MenteeEvolution } from "@/lib/evolution";
import { PROJECT_STATUS } from "@/lib/catalog";
import { MonthlyChart } from "@/components/evolution-chart";
import { Badge, Card } from "@/components/ui";

const MENTORSHIP_PT: Record<string, string> = { pending: "Pendente", active: "Ativa", completed: "Concluida" };
const REGISTRATION_PT: Record<string, string> = { requested: "Aguardando", approved: "Confirmada", waitlist: "Lista de espera", declined: "Recusada" };
const day = (d: string) => d.slice(0, 10).split("-").reverse().join("/");
const hours = (min: number) => (Math.round((min / 60) * 10) / 10).toString().replace(".", ",");

function Progress({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="mt-2">
      <div className="mb-0.5 flex justify-between gap-2 text-xs text-muted"><span>{label}</span><span>{done}/{total}{total ? ` · ${pct}%` : ""}</span></div>
      <div className="h-2 rounded-full bg-raised" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className="h-2 rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

const None = () => <p className="mt-2 text-sm text-muted">Sem dados ainda.</p>;

export function MenteeEvolutionView({ data }: { data: MenteeEvolution }) {
  return (
    <div className="space-y-6">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7" aria-label="Numeros da evolucao">
        {data.numbers.map((n) => (
          <li key={n.key} className="rounded-xl border border-line bg-surface px-3 py-3">
            <p className="text-2xl font-bold tabular-nums">{n.value}</p>
            <p className="text-xs text-muted">{n.label}</p>
            {n.note && <p className="mt-0.5 text-[11px] text-muted/80">{n.note}</p>}
          </li>
        ))}
      </ul>
      <Card>
        <h2 className="mb-3 font-semibold">Evolucao mes a mes</h2>
        <MonthlyChart months={data.months} series={data.series} title="Evolucao nos ultimos 12 meses" />
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Projetos ({data.projects.length})</h2>
          {data.projects.length === 0 ? <None /> : (
            <ul className="mt-3 space-y-4">
              {data.projects.map((p) => (
                <li key={p.id}>
                  <p className="text-sm font-medium [overflow-wrap:anywhere]"><Link href={`/projetos/${p.id}`} className="text-accent hover:underline">{p.title}</Link></p>
                  <p className="text-xs text-muted">{p.mine ? "Criou" : "Participa"} · {PROJECT_STATUS[p.status as keyof typeof PROJECT_STATUS] ?? p.status} · {p.deliveriesApproved} {p.deliveriesApproved === 1 ? "entrega aprovada" : "entregas aprovadas"}</p>
                  <Progress done={p.tasksDone} total={p.tasksTotal} label="Tarefas do projeto feitas" />
                  <Progress done={p.myDone} total={p.myTotal} label="Suas tarefas feitas" />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="font-semibold">Metas ({data.goals.length})</h2>
          {data.goals.length === 0 ? <None /> : (
            <ul className="mt-3 space-y-4">
              {data.goals.map((g) => (
                <li key={g.id}>
                  <p className="text-sm font-medium [overflow-wrap:anywhere]">{g.title} {g.status === "concluida" ? <Badge kind="approved" label="Concluida" /> : <Badge kind="pending" label="Em andamento" />}</p>
                  <p className="text-xs text-muted">{g.due_on ? `Prazo: ${day(g.due_on)}` : "Sem prazo"}{g.project ? ` · Projeto: ${g.project}` : ""}</p>
                  <Progress done={g.stepsDone} total={g.stepsTotal} label="Etapas feitas" />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="font-semibold">Mentorias ({data.mentorships.length})</h2>
          {data.mentorships.length === 0 ? <None /> : (
            <ul className="mt-3 space-y-2 text-sm">
              {data.mentorships.map((m) => (
                <li key={m.id} className="rounded-lg bg-raised px-3 py-2">
                  <p className="font-medium">{m.name} <span className="text-xs font-normal text-muted">· {MENTORSHIP_PT[m.status] ?? m.status}</span></p>
                  <p className="text-xs text-muted">Desde {day(m.since)} · {m.meetings} {m.meetings === 1 ? "encontro concluido" : "encontros concluidos"} · {hours(m.minutes)} h{m.myRating !== null ? ` · Sua avaliacao: ${m.myRating}/5` : ""}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="font-semibold">Eventos ({data.events.length})</h2>
          {data.events.length === 0 ? <None /> : (
            <ul className="mt-3 space-y-2 text-sm">
              {data.events.map((e) => (
                <li key={e.id} className="rounded-lg bg-raised px-3 py-2">
                  <p className="font-medium [overflow-wrap:anywhere]"><Link href={`/eventos/${e.id}`} className="text-accent hover:underline">{e.title}</Link></p>
                  <p className="text-xs text-muted">
                    {day(e.starts_at)} · {REGISTRATION_PT[e.status] ?? e.status} · {e.present ? "Presente" : "Sem presenca registrada"}
                    {e.certificate && <> · <Link href={`/certificados/${e.certificate}`} className="text-accent hover:underline">Certificado</Link></>}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
