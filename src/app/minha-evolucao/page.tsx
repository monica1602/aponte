import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { menteeEvolution } from "@/lib/evolution";
import { MenteeEvolutionView } from "@/components/evolution";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Minha evolucao — Ponte" };

export default async function MinhaEvolucaoPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.must_change_password) redirect("/primeiro-acesso");
  if (user.role !== "mentee") redirect("/dashboard");
  const data = await menteeEvolution(user.id);
  return (
    <div className="pb-10">
      <PageHeader eyebrow="Acompanhamento" title="Minha evolucao">
        Seus encontros, projetos, metas, eventos e certificados ao longo do tempo. So voce e a administracao da Ponte veem esta pagina.
      </PageHeader>
      <MenteeEvolutionView data={data} />
    </div>
  );
}
