import type { Cartao } from '@/data';
import type { DataLocal } from '@/domain/competencia';
import type { ItemComSituacao } from '@/domain/receber';
import { dataCurta } from '@/features/faturas/ListaDeCartoes';

export const dataCompleta = (data: DataLocal) => `${dataCurta(data)}/${data.slice(0, 4)}`;

export interface GrupoDeCobranca {
  chave: string;
  titulo: string;
  vencimento: DataLocal;
  itens: ItemComSituacao[];
  total: number;
  recebido: number;
  falta: number;
}

export function agruparCobrancas(itens: ItemComSituacao[], cartoes: Cartao[]) {
  const nomes = new Map(cartoes.map((cartao) => [cartao.id, cartao.nome]));
  const grupos = new Map<string, GrupoDeCobranca>();
  for (const item of itens) {
    const chave =
      item.emprestimoId !== undefined
        ? `emprestimo:${item.chave}`
        : item.contaFixaId !== undefined
          ? `conta:${item.chave}`
          : `cartao:${item.cartaoId}:${item.vencimento}`;
    let grupo = grupos.get(chave);
    if (!grupo) {
      const titulo =
        item.emprestimoId !== undefined
          ? `Empréstimo · ${item.descricao}`
          : item.contaFixaId !== undefined
            ? `Conta fixa · ${item.descricao}`
            : (nomes.get(item.cartaoId) ?? 'Cartão');
      grupo = {
        chave,
        titulo,
        vencimento: item.vencimento,
        itens: [],
        total: 0,
        recebido: 0,
        falta: 0,
      };
      grupos.set(chave, grupo);
    }
    grupo.itens.push(item);
    grupo.total += item.valor;
    grupo.recebido += item.abatido;
    grupo.falta += item.aberto;
  }
  return [...grupos.values()].sort((a, b) => a.vencimento.localeCompare(b.vencimento));
}

export function gruposPorItem(grupos: GrupoDeCobranca[]) {
  return new Map(
    grupos.flatMap((grupo) => grupo.itens.map((item) => [item.chave, grupo] as const)),
  );
}
