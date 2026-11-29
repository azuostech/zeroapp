import { SIMPLE_BLOCK_KEYS, createFinanceItem, createContaSubcat } from '../domain/defaults';

/**
 * Edição imutável do objeto de dados financeiros do mês (o mesmo shape de
 * normalizeFinancialData). Cada função devolve um novo objeto — nunca muta
 * o `data` recebido — pra ser fácil de testar e de usar em estado React.
 */

function cloneData(data) {
  return JSON.parse(JSON.stringify(data));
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
