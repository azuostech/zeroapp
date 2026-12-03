import { describe, expect, it } from 'vitest';
import {
  addSimpleItem,
  removeSimpleItem,
  updateSimpleItemField,
  updateSimpleItemRealizado,
  addContaGroup,
  removeContaGroup,
  updateContaGroupField,
  addContaSubcat,
  removeContaSubcat,
  updateContaSubcatField,
  updateContaSubcatRealizado,
  getPreviousPeriod,
  getNextPeriod
} from './finance-month-editor';

function baseData() {
  return {
    receitas: [{ nome: 'Salário', valor_previsto: '1000', valor_realizado: '0', realized: false, valor: '1000' }],
    contas: [
      {
        nome: 'Habitação',
        subcats: [{ nome: 'Aluguel', valor_previsto: '500', valor_realizado: '0', realized: false, valor: '500' }]
      }
    ]
  };
}

describe('finance-month-editor (blocos simples)', () => {
  it('adiciona um item em branco sem mutar o objeto original', () => {
    const original = baseData();
    const next = addSimpleItem(original, 'receitas');

    expect(original.receitas).toHaveLength(1);
    expect(next.receitas).toHaveLength(2);
    expect(next.receitas[1]).toMatchObject({ nome: '', realized: false });
  });

  it('remove um item pelo indice', () => {
    const data = { receitas: [{ nome: 'A' }, { nome: 'B' }, { nome: 'C' }] };
    const next = removeSimpleItem(data, 'receitas', 1);
    expect(next.receitas.map((item) => item.nome)).toEqual(['A', 'C']);
  });

  it('atualiza um campo de um item sem afetar os outros', () => {
    const next = updateSimpleItemField(baseData(), 'receitas', 0, 'valor_previsto', '1500');
    expect(next.receitas[0].valor_previsto).toBe('1500');
    expect(next.receitas[0].nome).toBe('Salário');
  });

  it('devolve o mesmo data se o indice nao existir', () => {
    const data = baseData();
    const next = updateSimpleItemField(data, 'receitas', 9, 'nome', 'x');
    expect(next).toBe(data);
  });

  it('preenche o previsto junto quando o item nunca teve previsto definido', () => {
    const data = { receitas: [{ nome: 'Bico', valor_previsto: '', valor_realizado: '0', realized: true }] };
    const next = updateSimpleItemRealizado(data, 'receitas', 0, '1');
    expect(next.receitas[0]).toMatchObject({ valor_realizado: '1', valor_previsto: '1' });
  });

  it('continua acompanhando o previsto enquanto o usuario digita o realizado', () => {
    let data = { receitas: [{ nome: 'Bico', valor_previsto: '', valor_realizado: '0', realized: true }] };
    data = updateSimpleItemRealizado(data, 'receitas', 0, '1');
    data = updateSimpleItemRealizado(data, 'receitas', 0, '13');
    data = updateSimpleItemRealizado(data, 'receitas', 0, '130');
    expect(data.receitas[0]).toMatchObject({ valor_realizado: '130', valor_previsto: '130' });
  });

  it('nao mexe no previsto quando ele ja foi definido explicitamente', () => {
    const data = { receitas: [{ nome: 'Salário', valor_previsto: '1000', valor_realizado: '0', realized: true }] };
    const next = updateSimpleItemRealizado(data, 'receitas', 0, '900');
    expect(next.receitas[0]).toMatchObject({ valor_realizado: '900', valor_previsto: '1000' });
  });
});

describe('finance-month-editor (contas: grupos e subcategorias)', () => {
  it('adiciona um grupo vazio', () => {
    const next = addContaGroup(baseData());
    expect(next.contas).toHaveLength(2);
    expect(next.contas[1]).toEqual({ nome: '', subcats: [] });
  });

  it('remove um grupo pelo indice', () => {
    const data = { contas: [{ nome: 'A', subcats: [] }, { nome: 'B', subcats: [] }] };
    const next = removeContaGroup(data, 0);
    expect(next.contas.map((g) => g.nome)).toEqual(['B']);
  });

  it('renomeia um grupo', () => {
    const next = updateContaGroupField(baseData(), 0, 'nome', 'Moradia');
    expect(next.contas[0].nome).toBe('Moradia');
  });

  it('adiciona uma subcategoria dentro do grupo certo', () => {
    const next = addContaSubcat(baseData(), 0);
    expect(next.contas[0].subcats).toHaveLength(2);
    expect(next.contas[0].subcats[1]).toMatchObject({ nome: '', realized: false });
  });

  it('remove uma subcategoria sem afetar outros grupos', () => {
    const data = {
      contas: [
        { nome: 'Habitação', subcats: [{ nome: 'Aluguel' }, { nome: 'Energia' }] },
        { nome: 'Transporte', subcats: [{ nome: 'Gasolina' }] }
      ]
    };
    const next = removeContaSubcat(data, 0, 0);
    expect(next.contas[0].subcats.map((s) => s.nome)).toEqual(['Energia']);
    expect(next.contas[1].subcats.map((s) => s.nome)).toEqual(['Gasolina']);
  });

  it('atualiza o valor previsto de uma subcategoria', () => {
    const next = updateContaSubcatField(baseData(), 0, 0, 'valor_previsto', '600');
    expect(next.contas[0].subcats[0].valor_previsto).toBe('600');
  });

  it('preenche o previsto da subcategoria junto quando ela nunca teve previsto definido', () => {
    const data = { contas: [{ nome: 'Habitação', subcats: [{ nome: 'Extra', valor_previsto: '', valor_realizado: '0', realized: true }] }] };
    const next = updateContaSubcatRealizado(data, 0, 0, '250');
    expect(next.contas[0].subcats[0]).toMatchObject({ valor_realizado: '250', valor_previsto: '250' });
  });
});

describe('navegacao de periodo', () => {
  it('volta para dezembro do ano anterior quando o mes atual e janeiro', () => {
    expect(getPreviousPeriod('01', '2026')).toEqual({ month: '12', year: '2025' });
  });

  it('volta um mes dentro do mesmo ano nos demais casos', () => {
    expect(getPreviousPeriod('06', '2026')).toEqual({ month: '05', year: '2026' });
  });

  it('avanca para janeiro do proximo ano quando o mes atual e dezembro', () => {
    expect(getNextPeriod('12', '2026')).toEqual({ month: '01', year: '2027' });
  });

  it('avanca um mes dentro do mesmo ano nos demais casos', () => {
    expect(getNextPeriod('06', '2026')).toEqual({ month: '07', year: '2026' });
  });
});
