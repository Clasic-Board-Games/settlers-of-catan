import { BOT_BLURB, GOALS, GOAL_IDS, MAX_PLAYERS, MIN_PLAYERS, ladderFor, rulesSummary, sanitizeTable, type BotLevel, type GoalId, type TableSettings } from '@frontier/rules';
import { GOAL_ART, joinRoom } from './lobby.js';
import { net } from './net.js';
import { $, esc } from './ui.js';

let S: TableSettings = sanitizeTable({ goal: 10, players: 4, name: '', ranked: false });
let ranked = true;
let bots: BotLevel | 'mix' = 2;

function render() {
  const G = GOALS[S.goal];
  $('#modeCards').innerHTML = GOAL_IDS.map(k => `<button type="button" class="mode${k === S.goal ? ' on' : ''}" data-goal="${k}" role="radio" aria-checked="${k === S.goal}" style="--mc:${GOAL_ART[k]}"><b>${GOALS[k].label}</b><small>${esc(GOALS[k].blurb)}</small><span class="meta">${GOALS[k].minutes} min · ${k === 10 ? 'can be ranked' : 'casual'}</span></button>`).join('');
  const lad = ladderFor(S, S.players);
  const f: string[] = [];
  const sizes = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => i + MIN_PLAYERS);
  f.push(`<div class="field"><span>Players at the table</span><div class="seg" id="sizeSeg">${sizes.map(n => `<button type="button" data-n="${n}" class="${S.players === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>`);
  f.push(`<div class="field"><span>Table type</span><div class="seg">${(['ranked', 'casual'] as const).map(k => `<button type="button" data-rk="${k}" class="${(k === 'ranked') === (ranked && !!lad) ? 'on' : ''}" ${k === 'ranked' && !lad ? 'disabled' : ''}>${k === 'ranked' ? 'Ranked' : 'Casual'}</button>`).join('')}</div></div>`);
  f.push(`<label class="field"><span>Bots fill empty seats</span><select id="setDiff"><option value="mix" ${bots === 'mix' ? 'selected' : ''}>Mixed (one of each level)</option>${([1, 2, 3] as BotLevel[]).map(l => `<option value="${l}" ${l === bots ? 'selected' : ''}>${BOT_BLURB[l]}</option>`).join('')}</select></label>`);
  f.push(`<label class="field"><span>Table name</span><input id="setName" maxlength="40" value="${esc(S.name)}" placeholder="${esc(G.label)} frontier"></label>`);
  if (!(ranked && lad)) {
    f.push(`<div class="field"><span>Island</span><div class="seg">${(['random', 'starter'] as const).map(k => `<button type="button" data-isl="${k}" class="${S.island === k ? 'on' : ''}" ${k === 'starter' && S.players > 4 ? 'disabled' : ''}>${k === 'random' ? 'Random island' : 'Starter island'}</button>`).join('')}</div></div>`);
    f.push(`<label class="field check"><input type="checkbox" id="setFriendly" ${S.friendly ? 'checked' : ''}> <span>Friendly Blackout: it can't hit a player with 2 points or fewer</span></label>`);
  }
  $('#form').innerHTML = f.join('');
  const isRanked = ranked && !!lad;
  $('#sumStatus').innerHTML = isRanked
    ? `<span class="tag rk">Ranked · ${ladderFor(S, S.players) === 'big' ? 'Big Island' : 'Frontier'} ladder</span>`
    : `<span class="tag">Casual</span> <span class="note">${S.goal !== 10 || S.friendly || S.island !== 'random' ? 'Only the official 10-point game can be ranked.' : "Wins count, ratings don't move."}</span>`;
  $('#sumList').innerHTML = rulesSummary(S, S.players).map(x => `<li>${esc(x)}</li>`).join('');
}

export function renderPresets() { render(); }

export function initSetup() {
  $('#modeCards').addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-goal]');
    if (b) { S = sanitizeTable({ ...S, goal: +b.dataset.goal! as GoalId, ranked: false }); if (S.goal !== 10) ranked = false; render(); }
  });
  $('#form').addEventListener('click', e => {
    const t = e.target as HTMLElement;
    const n = t.closest<HTMLElement>('[data-n]');
    const rk = t.closest<HTMLElement>('[data-rk]');
    const isl = t.closest<HTMLElement>('[data-isl]');
    if (n) { const p = +n.dataset.n!; S = { ...S, players: p, island: p > 4 ? 'random' : S.island }; }
    else if (rk) { ranked = rk.dataset.rk === 'ranked'; if (ranked) S = { ...S, goal: 10, island: 'random', friendly: false }; }
    else if (isl) S = { ...S, island: isl.dataset.isl as 'random' | 'starter' };
    else return;
    render();
  });
  $('#form').addEventListener('change', e => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'setFriendly') { S = { ...S, friendly: t.checked }; render(); }
    if (t.id === 'setDiff') bots = t.value === 'mix' ? 'mix' : (+t.value as BotLevel);
  });
  $('#form').addEventListener('input', e => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'setName') S = { ...S, name: t.value.slice(0, 40) };
  });
  $('#create').addEventListener('click', () => {
    const settings = { ...S, name: S.name.trim() || `${GOALS[S.goal].label} frontier`, ranked: ranked && !!ladderFor(S, S.players) };
    void joinRoom(net.createTable(settings, bots));
  });
  render();
}
