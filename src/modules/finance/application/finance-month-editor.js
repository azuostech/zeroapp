import { SIMPLE_BLOCK_KEYS, createFinanceItem, createContaSubcat } from '../domain/defaults';

/**
 * Edição imutável do objeto de dados financeiros do mês (o mesmo shape de
 * normalizeFinancialData). Cada função devolve um novo objeto — nunca muta
 * o `data` recebido — pra ser fácil de testar e de usar em estado React.
 */

function cloneData(data) {
  return JSON.parse(JSON.stringify(data));
}

function temValorDefinido(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

/**
 * Decide se o previsto deve acompanhar um novo valor digitado em realizado:
 * quando nunca houve previsto definido, ou quando o previsto atual ainda é
 * uma cópia do realizado anterior (ou seja, o usuário não editou o previsto
 * manualmente depois que ele passou a acompanhar o realizado). Sem isso,
 * acompanhar só o primeiro caractere digitado deixaria o previsto parado
 * num valor parcial enquanto o realizado continua sendo digitado.
 */
function devePreencherPrevistoComRealizado(item) {
  const previstoAtual = item.valor_previsto ?? item.valor;
  if (!temValorDefinido(previstoAtual)) return true;
  const realizadoAnterior = item.valor_realizado;
  return temValorDefinido(realizadoAnterior) && String(previstoAtual).trim() === String(realizadoAnterior).trim();
}

export function isSimpleBlock(blockKey) {
  return SIMPLE_BLOCK_KEYS.includes(blockKey);
}

export function addSimpleItem(data, blockKey) {
  const next = cloneData(data);
  next[blockKey] = [...(next[blockKey] || []), createFinanceItem('')];
  return next;
}

export function removeSimpleItem(data, blockKey, index) {
  const next = cloneData(data);
  next[blockKey] = (next[blockKey] || []).filter((_, i) => i !== index);
  return next;
}

export function updateSimpleItemField(data, blockKey, index, field, value) {
  const next = cloneData(data);
  const list = next[blockKey] || [];
  if (!list[index]) return data;
  list[index] = { ...list[index], [field]: value };
  next[blockKey] = list;
  return next;
}

/**
 * Atualiza o valor realizado de um item simples. Se o item nunca teve um
 * previsto definido, o previsto passa a acompanhar o realizado (sem isso,
 * marcar algo como pago sem previsto prévio deixava o previsto travado em
 * "não definido" pra sempre, quebrando a comparação previsto x realizado).
 */
export function updateSimpleItemRealizado(data, blockKey, index, value) {
  const next = cloneData(data);
  const list = next[blockKey] || [];
  if (!list[index]) return data;
  const atual = list[index];
  const devePreencherPrevisto = devePreencherPrevistoComRealizado(atual);
  list[index] = {
    ...atual,
    valor_realizado: value,
    ...(devePreencherPrevisto ? { valor_previsto: value } : null)
  };
  next[blockKey] = list;
  return next;
}

export function addContaGroup(data) {
  const next = cloneData(data);
  next.contas = [...(next.contas || []), { nome: '', subcats: [] }];
  return next;
}

export function removeContaGroup(data, groupIndex) {
  const next = cloneData(data);
  next.contas = (next.contas || []).filter((_, i) => i !== groupIndex);
  return next;
}

export function updateContaGroupField(data, groupIndex, field, value) {
  const next = cloneData(data);
  const groups = next.contas || [];
  if (!groups[groupIndex]) return data;
  groups[groupIndex] = { ...groups[groupIndex], [field]: value };
  next.contas = groups;
  return next;
}

export function addContaSubcat(data, groupIndex) {
  const next = cloneData(data);
  const groups = next.contas || [];
  if (!groups[groupIndex]) return data;
  const group = groups[groupIndex];
  groups[groupIndex] = { ...group, subcats: [...(group.subcats || []), createContaSubcat('')] };
  next.contas = groups;
  return next;
}

export function removeContaSubcat(data, groupIndex, subcatIndex) {
  const next = cloneData(data);
  const groups = next.contas || [];
  if (!groups[groupIndex]) return data;
  const group = groups[groupIndex];
  groups[groupIndex] = { ...group, subcats: (group.subcats || []).filter((_, i) => i !== subcatIndex) };
  next.contas = groups;
  return next;
}

export function updateContaSubcatField(data, groupIndex, subcatIndex, field, value) {
  const next = cloneData(data);
  const groups = next.contas || [];
  if (!groups[groupIndex]) return data;
  const group = groups[groupIndex];
  const subcats = group.subcats || [];
  if (!subcats[subcatIndex]) return data;
  const nextSubcats = [...subcats];
  nextSubcats[subcatIndex] = { ...nextSubcats[subcatIndex], [field]: value };
  groups[groupIndex] = { ...group, subcats: nextSubcats };
  next.contas = groups;
  return next;
}

/**
 * Mesma regra de updateSimpleItemRealizado, mas pra subcategorias dentro de
 * "Pagar as Contas" (data.contas[grupo].subcats[subcat]).
 */
export function updateContaSubcatRealizado(data, groupIndex, subcatIndex, value) {
  const next = cloneData(data);
  const groups = next.contas || [];
  if (!groups[groupIndex]) return data;
  const group = groups[groupIndex];
  const subcats = group.subcats || [];
  if (!subcats[subcatIndex]) return data;
  const atual = subcats[subcatIndex];
  const devePreencherPrevisto = devePreencherPrevistoComRealizado(atual);
  const nextSubcats = [...subcats];
  nextSubcats[subcatIndex] = {
    ...atual,
    valor_realizado: value,
    ...(devePreencherPrevisto ? { valor_previsto: value } : null)
  };
  groups[groupIndex] = { ...group, subcats: nextSubcats };
  next.contas = groups;
  return next;
}

export function getPreviousPeriod(month, year) {
  const monthNumber = Number(month);
  const yearNumber = Number(year);
  if (!Number.isInteger(monthNumber) || !Number.isInteger(yearNumber)) return null;
  if (monthNumber === 1) return { month: '12', year: String(yearNumber - 1) };
  return { month: String(monthNumber - 1).padStart(2, '0'), year: String(yearNumber) };
}

export function getNextPeriod(month, year) {
  const monthNumber = Number(month);
  const yearNumber = Number(year);
  if (!Number.isInteger(monthNumber) || !Number.isInteger(yearNumber)) return null;
  if (monthNumber === 12) return { month: '01', year: String(yearNumber + 1) };
  return { month: String(monthNumber + 1).padStart(2, '0'), year: String(yearNumber) };
}
