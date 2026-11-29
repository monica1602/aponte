import Link from "next/link";
import type { EvolutionNumber, MenteeEvolution, MentorEvolution, ToolCount } from "@/lib/evolution";
import { PROJECT_STATUS } from "@/lib/catalog";
import { MonthlyChart, PickChart } from "@/components/evolution-chart";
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
const EVENT_PT: Record<string, string> = { published: "Publicado", draft: "Rascunho", pending: "Aguardando aprovacao", rejected: "Recusado", cancelled: "Cancelado" };

function Numbers({ items }: { items: EvolutionNumber[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7" aria-label="Numeros da evolucao">
      {items.map((n) => (
        <li key={n.key} className="rounded-xl border border-line bg-surface px-3 py-3">
          <p className="text-2xl font-bold tabular-nums">{n.value}</p>
          <p className="text-xs text-muted">{n.label}</p>
          {n.note && <p className="mt-0.5 text-[11px] text-muted/80">{n.note}</p>}
        </li>
      ))}
    </ul>
  );
}

function Tags({ label, items, empty }: { label: string; items: string[]; empty: string }) {
  return (
    <div className="mt-2">
      <p className="text-xs text-muted">{label}</p>
      {items.length === 0 ? <p className="text-xs text-muted/80">{empty}</p> : (
        <ul className="mt-1 flex flex-wrap gap-1">{items.map((t) => <li key={t} className="rounded-full border border-line px-2 py-0.5 text-[11px]">{t}</li>)}</ul>
      )}
    </div>
  );
}

function ToolBars({ items }: { items: ToolCount[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="mt-2">
      <p className="text-xs text-muted">Ferramentas praticadas em conjunto (tarefas concluidas)</p>
      {items.length === 0 ? <p className="text-xs text-muted/80">Sem dados ainda.</p> : (
        <ul className="mt-1 space-y-1">
          {items.map((t) => (
            <li key={t.label} className="flex items-center gap-2 text-xs">
              <span className="w-28 shrink-0 truncate" title={t.label}>{t.label}</span>
              <span className="h-2 flex-1 rounded-full bg-raised"><span className="block h-2 rounded-full bg-emerald-400" style={{ width: `${(t.value / max) * 100}%` }} /></span>
              <span className="w-6 text-right tabular-nums">{t.value}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MenteeEvolutionView({ data }: { data: MenteeEvolution }) {
  return (
    <div className="space-y-6">
      <Numbers items={data.numbers} />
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

export function MentorEvolutionView({ data }: { data: MentorEvolution }) {
  const people = data.mentored.people;
  return (
    <div className="space-y-6">
      <Numbers items={data.numbers} />
      <Card>
        <h2 className="mb-3 font-semibold">Evolucao mes a mes</h2>
        <MonthlyChart months={data.months} series={data.series} title="Evolucao nos ultimos 12 meses" />
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Seus projetos ({data.projects.length})</h2>
          {data.projects.length === 0 ? <None /> : (
            <ul className="mt-3 space-y-4">
              {data.projects.map((p) => (
                <li key={p.id}>
                  <p className="text-sm font-medium [overflow-wrap:anywhere]"><Link href={`/projetos/${p.id}`} className="text-accent hover:underline">{p.title}</Link></p>
                  <p className="text-xs text-muted">{PROJECT_STATUS[p.status as keyof typeof PROJECT_STATUS] ?? p.status} · {p.participants} {p.participants === 1 ? "participante" : "participantes"} · {p.deliveriesApproved} {p.deliveriesApproved === 1 ? "entrega aprovada" : "entregas aprovadas"}</p>
                  <Progress done={p.tasksDone} total={p.tasksTotal} label="Tarefas feitas" />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="font-semibold">Seus eventos ({data.events.length})</h2>
          {data.events.length === 0 ? <None /> : (
            <ul className="mt-3 space-y-2 text-sm">
              {data.events.map((e) => (
                <li key={e.id} className="rounded-lg bg-raised px-3 py-2">
                  <p className="font-medium [overflow-wrap:anywhere]"><Link href={`/eventos/${e.id}`} className="text-accent hover:underline">{e.title}</Link></p>
                  <p className="text-xs text-muted">{day(e.starts_at)} · {EVENT_PT[e.status] ?? e.status} · {e.confirmed} {e.confirmed === 1 ? "inscricao confirmada" : "inscricoes confirmadas"} · {e.present} {e.present === 1 ? "presente" : "presentes"}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="font-semibold">Mentorias ({data.mentorships.length})</h2>
          {data.mentorships.length === 0 ? <None /> : (
            <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {data.mentorships.map((m) => (
                <li key={m.id} className="rounded-lg bg-raised px-3 py-2">
                  <p className="font-medium">{m.name} <span className="text-xs font-normal text-muted">· {MENTORSHIP_PT[m.status] ?? m.status}</span></p>
                  <p className="text-xs text-muted">Desde {day(m.since)} · {m.meetings} {m.meetings === 1 ? "encontro concluido" : "encontros concluidos"} · {hours(m.minutes)} h{m.myRating !== null ? ` · Sua avaliacao: ${m.myRating}/5` : ""}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <section aria-labelledby="meus-mentorados" className="space-y-4">
        <div>
          <h2 id="meus-mentorados" className="text-lg font-semibold">Meus mentorados ({people.length})</h2>
          <p className="text-xs text-muted">So o que envolve voce: encontros, metas (com mentoria ativa), projetos e eventos em conjunto e ferramentas.</p>
        </div>
        {people.length === 0 ? <Card><None /></Card> : (
          <>
            <Card>
              <h3 className="mb-3 font-semibold">Evolucao dos mentorados mes a mes</h3>
              <PickChart
                title="Evolucao dos mentorados nos ultimos 12 meses"
                series={data.mentored.series}
                options={[{ key: "all", label: "Todos os mentorados", months: data.mentored.all }, ...people.map((p) => ({ key: String(p.id), label: p.name, months: p.months }))]}
              />
            </Card>
            <ul className="grid gap-4 lg:grid-cols-2" aria-label="Mentorados">
              {people.map((p) => (
                <li key={p.id}>
                  <Card>
                    <p className="font-semibold">{p.name} <span className="text-xs font-normal text-muted">· Mentoria {MENTORSHIP_PT[p.status]?.toLowerCase() ?? p.status} desde {day(p.since)}</span></p>
                    <p className="mt-1 text-xs text-muted">{p.meetings} {p.meetings === 1 ? "encontro concluido" : "encontros concluidos"} com voce · {hours(p.minutes)} h</p>
                    {p.goals ? (
                      <>
                        <Progress done={p.goals.done} total={p.goals.total} label="Metas concluidas" />
                        <Progress done={p.goals.stepsDone} total={p.goals.stepsTotal} label="Etapas feitas" />
                      </>
                    ) : <p className="mt-2 text-xs text-muted/80">Metas visiveis so com mentoria ativa.</p>}
                    <div className="mt-3">
                      <p className="text-xs text-muted">Projetos em conjunto ({p.projects.length})</p>
                      {p.projects.length === 0 ? <p className="text-xs text-muted/80">Sem dados ainda.</p> : (
                        <ul className="space-y-2">
                          {p.projects.map((pr) => (
                            <li key={pr.id}>
                              <p className="text-sm [overflow-wrap:anywhere]"><Link href={`/projetos/${pr.id}`} className="text-accent hover:underline">{pr.title}</Link> <span className="text-xs text-muted">· {pr.deliveriesApproved} {pr.deliveriesApproved === 1 ? "entrega aprovada" : "entregas aprovadas"}</span></p>
                              <Progress done={pr.myDone} total={pr.myTotal} label="Tarefas dele(a) feitas" />
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="mt-3">
                      <p className="text-xs text-muted">Eventos em conjunto ({p.events.length})</p>
                      {p.events.length === 0 ? <p className="text-xs text-muted/80">Sem dados ainda.</p> : (
                        <ul className="space-y-1 text-sm">
                          {p.events.map((e) => (
                            <li key={e.id} className="[overflow-wrap:anywhere]"><Link href={`/eventos/${e.id}`} className="text-accent hover:underline">{e.title}</Link> <span className="text-xs text-muted">· {day(e.starts_at)} · {e.present ? "Presente" : "Sem presenca registrada"}</span></li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <Tags label="Ferramentas que domina" items={p.tools} empty="Nao informadas no perfil." />
                    <Tags label="Quer aprender e voce domina" items={p.canTeach} empty="Nenhuma em comum." />
                    <ToolBars items={p.practiced} />
                  </Card>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
