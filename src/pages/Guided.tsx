// Conversations guidées avec Orla : création de position et réorganisation.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, State, needsCeo } from '../store';
import { Avatar } from '../ui';
import { GRADES, CONTRACTS, COMPANY } from '../data';
import { euros, fmtDate, norm } from '../util';
import { orgPeople } from '../OrgChart';
import { Mini } from '../team';
import { reorgImpacts, ImpactList, Impact } from '../veille5';

type Opt = { v: string; l: string; sub?: string };
type Ans = Record<string, any>;
type StepDef = {
  key: string;
  ask: (a: Ans, s: State) => string;
  kind: 'choice' | 'multi' | 'text' | 'pair' | 'info';
  options?: (a: Ans, s: State) => Opt[];
  def?: (a: Ans, s: State) => any;
  skip?: (a: Ans, s: State) => boolean;
  placeholder?: string;
};
type Flow = { title: string; steps: StepDef[]; summary: (a: Ans, s: State) => { lines: [string, string][]; cta: string; note?: string; impacts?: Impact[] }; run: (a: Ans, s: State, act: any) => string };

const people = (s: State) => orgPeople(s).filter(p => !(p.exitDate && p.exitDate < s.today));
const nameOf = (s: State, id?: string) => people(s).find(p => p.id === id)?.name ?? '';
const first = (n: string) => n.split(' ')[0];
const reportsOf = (s: State, id: string) => people(s).filter(p => p.managerId === id && p.id !== 'journeh');
const scopeIds = (s: State) => s.role === 'hrbp' ? people(s).filter(p => p.dept === 'Produit' || p.dept === 'Tech').map(p => p.id) : people(s).map(p => p.id);
const managers = (s: State) => people(s).filter(p => reportsOf(s, p.id).length > 0 && scopeIds(s).includes(p.id));
const nextMonth = (d: string) => { const [y, m] = d.split('-').map(Number); return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`; };
// Sans doublon : en décembre, le 1er du mois prochain est aussi le 1er janvier (deux clés identiques laissaient un bouton fantôme).
const DATE_OPTS = (s: State): Opt[] => [{ v: s.today, l: 'Aujourd’hui' }, { v: nextMonth(s.today), l: 'Le 1er du mois prochain', sub: fmtDate(nextMonth(s.today)) }, { v: '2027-01-01', l: 'Le 1er janvier 2027' }].filter((o, i, l) => l.findIndex(x => x.v === o.v) === i);
const gradeFor = (t: string) => /VP|head|directeur|directrice/i.test(t) ? 'G11' : /lead|senior|principal/i.test(t) ? 'G10' : /project manager/i.test(t) ? 'G8' : /chef|manager|ingénieur|product owner/i.test(t) ? 'G9' : /stagiaire|alternant|junior/i.test(t) ? 'G7' : 'G8';

// ---------- Créer une position ----------
const POSITION: Flow = {
  title: 'Créer une position',
  steps: [
    { key: 'mgr', kind: 'choice', ask: () => 'Bonjour ! On crée une position ensemble. À qui sera-t-elle rattachée ?', options: (_a, s) => managers(s).map(p => ({ v: p.id, l: p.name, sub: p.title })) },
    { key: 'title', kind: 'text', ask: (a, s) => a._pre ? `Bonjour ! On crée une position dans ${s.role === 'manager' && a.mgr === 'marc' ? 'ton équipe' : `l’équipe de ${first(a.mgrName)}`}. Quel est l’intitulé du poste ?` : `Quel est l’intitulé du poste dans l’équipe de ${first(a.mgrName)} ?`, placeholder: 'Ex. Product Owner data', options: (a, s) => (people(s).find(p => p.id === a.mgr)?.dept === 'Tech' ? ['Développeur back-end', 'Ingénieur QA', 'Développeuse mobile'] : people(s).find(p => p.id === a.mgr)?.dept === 'Marketing' ? ['Chargé d’acquisition', 'Content manager'] : ['Product Owner data', 'Chef de produit', 'Product designer']).map(t => ({ v: t, l: t })) },
    { key: 'count', kind: 'choice', ask: () => 'Combien de positions identiques ? Une position correspond à un siège.', options: () => ['1', '2', '3'].map(v => ({ v, l: v })) },
    { key: 'grade', kind: 'choice', ask: a => `Je propose le grade ${gradeFor(a.title)} pour « ${a.title} ». On part là-dessus ?`, options: a => GRADES.map(g => ({ v: g.code, l: g.code + (g.code === gradeFor(a.title) ? ' (recommandé)' : ''), sub: `${euros(g.min)} à ${euros(g.max)}` })), def: a => gradeFor(a.title) },
    { key: 'contract', kind: 'choice', ask: () => 'Quel type de contrat ?', options: () => CONTRACTS.map(c => ({ v: c, l: c })) },
    { key: 'site', kind: 'choice', ask: (a, s) => s.role === 'manager' && a.mgr === 'marc' ? `Sur quel site ? Tu es basé à ${a.mgrLoc}.` : `Sur quel site ? ${first(a.mgrName)} est basé à ${a.mgrLoc}.`, options: () => COMPANY.sites.map(c => ({ v: c, l: c })), def: a => a.mgrLoc },
    { key: 'reason', kind: 'choice', ask: () => 'Quel est le motif de la demande ?', options: () => ['Création de poste', 'Remplacement', 'Croissance d’activité', 'Réorganisation'].map(v => ({ v, l: v })) },
    { key: 'rec', kind: 'choice', ask: () => 'Quel recruteur suivra ce poste ? Il le retrouvera dans son espace dès la validation.', options: () => [{ v: 'lucie', l: 'Lucie Garnier', sub: 'Chargée de recrutement' }, { v: 'camille', l: 'Camille Laurent', sub: 'Responsable recrutement' }] },
    { key: 'lead', kind: 'choice', ask: () => 'Est-ce une position de leadership ? Ce flag n’est visible que par les RH et sert ensuite en revue de rémunération et en talent review.', options: () => [{ v: 'non', l: 'Non' }, { v: 'oui', l: 'Oui, position de leadership' }] },
    { key: 'desc', kind: 'choice', ask: () => 'Je rédige la fiche de poste à partir des positions similaires ?', options: () => [{ v: 'oui', l: 'Oui, rédige-la' }, { v: 'non', l: 'Non, plus tard' }] },
    { key: 'launch', kind: 'choice', skip: (_a, s) => s.role !== 'drh', ask: () => 'Tu as les droits pour ouvrir cette position sans circuit de validation. Je lance aussi le recrutement ?', options: () => [{ v: 'oui', l: 'Oui, lance le recrutement' }, { v: 'non', l: 'Non, juste créer la position' }] },
  ],
  summary: (a, s) => {
    const g = GRADES.find(x => x.code === a.grade)!;
    const circuit = s.role === 'drh' ? 'Aucun, tu valides en tant que DRH' : needsCeo(a.grade, s.config) ? 'DRH puis CEO (grade au-dessus du seuil)' : 'DRH';
    return {
      lines: [['Poste', `${a.count} × ${a.title}`], ['Rattachement', a.mgrName], ['Grade', `${a.grade}, ${euros(g.min)} à ${euros(g.max)}`], ['Contrat et site', `${a.contract}, ${a.site}`], ['Motif', a.reason], ['Recruteur', a.rec === 'camille' ? 'Camille Laurent' : 'Lucie Garnier'], ...(s.role === 'manager' ? [] : [['Leadership position', a.lead === 'oui' ? 'Oui' : 'Non'] as [string, string]]), ['Circuit de validation', circuit], ...(a.launch === 'oui' ? [['Recrutement', 'Annonce générée et prête à diffuser'] as [string, string]] : [])],
      cta: s.role === 'drh' ? (a.launch === 'oui' ? 'Créer et lancer le recrutement' : 'Créer la position') : 'Créer et envoyer en validation',
    };
  },
  run: (a, s, act) => {
    const m = people(s).find(p => p.id === a.mgr)!;
    const desc = a.desc === 'oui' ? `Mission\nRejoindre l’équipe de ${m.name} en tant que ${a.title}.\n\nResponsabilités\nContribuer à la roadmap de l’équipe ${m.dept}.\nTravailler avec le produit, la tech et les clients.\n\nProfil recherché\nExpérience confirmée sur un poste similaire, idéalement en SaaS B2B.` : '';
    const ids: string[] = act.createPositions({ title: a.title, grade: a.grade, contract: a.contract, location: a.site, managerId: a.mgr, compManagerId: a.mgr, dept: m.dept, jobDesc: desc, leadership: a.lead === 'oui', hrbpId: 'ines', recruiterId: a.rec, jobFamily: m.dept === 'Tech' ? 'Ingénierie logicielle' : 'Product Management' }, Number(a.count), s.role === 'drh' ? 'approved' : true);
    if (s.role === 'drh' && a.launch === 'oui') { setTimeout(() => act.createJob(ids), 80); return 'C’est fait : la position est ouverte et l’annonce est prête. Je t’emmène sur le recrutement.'; }
    return s.role === 'drh' ? 'C’est fait : la position est ouverte et visible dans l’organigramme comme poste vacant.' : `C’est fait : ${a.count > 1 ? 'les positions sont envoyées' : 'la position est envoyée'} à Hélène Marchal (DRH) pour validation. Tu recevras sa décision dans tes notifications.`;
  },
};

// ---------- Réorganisation ----------
// Trois cas d'entrée, volontairement larges ; Orla précise ensuite par des questions (sort de l'équipe, position, date).
// Les formulaires en cours, demandes en attente et droits suivent automatiquement le nouveau rattachement : rien à clôturer à la main.
const n1Of = (s: State, id?: string) => people(s).find(p => p.id === id)?.managerId;
const hasTeam = (a: Ans, s: State) => !!a.leaver && reportsOf(s, a.leaver).length > 0;
const teamKind = (a: Ans, s: State) => (a.type === 'depart' || a.type === 'suppr') && hasTeam(a, s);
const REORG: Flow = {
  title: 'Gérer une réorganisation',
  steps: [
    { key: 'type', kind: 'choice', ask: () => 'D’accord, on prépare une réorganisation. Explique-moi le contexte : de quoi s’agit-il ?', options: () => [
      { v: 'depart', l: 'Départ d’un manager' },
      { v: 'suppr', l: 'Suppression d’un poste dans l’organigramme' },
      { v: 'move', l: 'Changer le rattachement d’une personne' },
    ] },
    // Départ d'un manager ou suppression d'un poste : quelle personne, puis que devient son équipe
    { key: 'leaver', kind: 'choice', skip: a => a.type !== 'depart' && a.type !== 'suppr', ask: a => a.type === 'depart' ? 'Quel manager quitte son poste ?' : 'Quel poste est supprimé ?', options: (a, s) => (a.type === 'depart' ? managers(s) : people(s).filter(p => scopeIds(s).includes(p.id) && (reportsOf(s, p.id).length > 0 || s.leaders.includes(p.id)))).filter(p => p.managerId && p.id !== 'thomas' && p.id !== 'helene').map(p => ({ v: p.id, l: p.name, sub: `${p.title}${reportsOf(s, p.id).length ? `, ${reportsOf(s, p.id).length} personne(s)` : ''}` })) },
    { key: 'how', kind: 'choice', skip: (a, s) => !teamKind(a, s), ask: (a, s) => `${first(nameOf(s, a.leaver))} encadre ${reportsOf(s, a.leaver).map(p => first(p.name)).join(', ')}. Que devient son équipe ?`, options: (a, s) => [
      { v: 'all', l: 'Reprise en entier par un autre manager' },
      { v: 'split', l: 'Répartie entre plusieurs managers' },
      { v: 'n1', l: `Rattachée à ${nameOf(s, n1Of(s, a.leaver))}`, sub: 'Son responsable actuel' },
      ...(a.type === 'suppr' && reportsOf(s, a.leaver).length >= 2 ? [{ v: 'divs', l: 'Scindée en nouvelles entités, avec des leaders promus' }] : []),
    ] },
    { key: 'taker', kind: 'choice', skip: a => a.how !== 'all' && a.how !== 'split', ask: (a, s) => a.how === 'all' ? `Qui reprend l’équipe de ${first(nameOf(s, a.leaver))} ?` : 'Qui reprend une partie de l’équipe ?', options: (a, s) => people(s).filter(p => p.id !== a.leaver && p.id !== n1Of(s, a.leaver) && (p.managerId === n1Of(s, a.leaver) || p.dept === people(s).find(x => x.id === a.leaver)?.dept) && !reportsOf(s, a.leaver).some(r => r.id === p.id)).map(p => ({ v: p.id, l: p.name, sub: p.title })) },
    { key: 'split', kind: 'multi', skip: a => a.how !== 'split', ask: (a, s) => `Qui passe sous ${first(nameOf(s, a.taker))} ? Je propose la moitié de l’équipe, tu peux ajuster.`, options: (a, s) => reportsOf(s, a.leaver).map(p => ({ v: p.id, l: p.name, sub: p.title })), def: (a, s) => reportsOf(s, a.leaver).slice(0, Math.ceil(reportsOf(s, a.leaver).length / 2)).map(p => p.id) },
    { key: 'rest', kind: 'choice', skip: (a, s) => a.how !== 'split' || reportsOf(s, a.leaver).every(p => a.split.includes(p.id)), ask: (a, s) => `Et les autres (${reportsOf(s, a.leaver).filter(p => !a.split.includes(p.id)).map(p => first(p.name)).join(', ')}) ?`, options: (a, s) => { const n1 = n1Of(s, a.leaver)!; return [{ v: n1, l: `Rattachés à ${nameOf(s, n1)}` }, ...people(s).filter(p => p.id !== n1 && p.id !== a.leaver && p.id !== a.taker && managers(s).some(m => m.id === p.id)).slice(0, 3).map(p => ({ v: p.id, l: `Plutôt à ${p.name}` }))]; } },
    // Nouvelles entités avec leaders promus
    { key: 'divs', kind: 'pair', skip: a => a.how !== 'divs', ask: (a, s) => `Comment s’appellent les deux nouvelles entités qui reprennent le périmètre de ${first(nameOf(s, a.leaver))} ?`, def: (a, s) => /Marketing/.test(people(s).find(p => p.id === a.leaver)?.title ?? '') ? ['Marketing', 'Branding'] : ['Entité A', 'Entité B'] },
    { key: 'lead1', kind: 'choice', skip: a => a.how !== 'divs', ask: a => `Qui prend la tête de ${a.divs[0]} ?`, options: (a, s) => [...reportsOf(s, a.leaver).map(p => ({ v: p.id, l: p.name, sub: p.title + (s.hipo.includes(p.id) ? ' · High potential' : '') })), { v: 'ext', l: 'Recruter en externe' }] },
    { key: 'lead2', kind: 'choice', skip: a => a.how !== 'divs', ask: a => `Et de ${a.divs[1]} ?`, options: (a, s) => [...reportsOf(s, a.leaver).filter(p => p.id !== a.lead1).map(p => ({ v: p.id, l: p.name, sub: p.title + (s.hipo.includes(p.id) ? ' · High potential' : '') })), { v: 'ext', l: 'Recruter en externe' }] },
    { key: 'promo', kind: 'choice', skip: a => a.how !== 'divs', ask: (a, s) => { const top = n1Of(s, a.leaver) === 'thomas'; return `${[a.lead1, a.lead2].filter(x => x !== 'ext').map(x => first(nameOf(s, x))).join(' et ')} ${[a.lead1, a.lead2].filter(x => x !== 'ext').length > 1 ? 'sont promus' : 'est promu(e)'} : je propose « ${top ? 'VP' : 'Head of'} ${a.divs[0]} » et « ${top ? 'VP' : 'Head of'} ${a.divs[1]} »${top ? ' en G11, avec entrée au COMEX' : ' en G10'} et le flag Leadership position. On valide ?`; }, options: () => [{ v: 'ok', l: 'Oui, c’est bon' }, { v: 'g10', l: 'Un niveau en dessous' }] },
    // Ce que devient la position ou la personne
    { key: 'seat', kind: 'choice', skip: a => a.type !== 'depart', ask: (a, s) => `Que fait-on de la position de ${first(nameOf(s, a.leaver))} ?`, options: () => [{ v: 'vacant', l: 'La garder vacante pour recruter' }, { v: 'delete', l: 'Supprimer la position' }, { v: 'later', l: 'Décider plus tard' }] },
    { key: 'former', kind: 'choice', skip: a => a.type !== 'suppr', ask: (a, s) => `Et pour ${nameOf(s, a.leaver)} ?`, options: () => [{ v: 'mobility', l: 'Nouveau rôle en mobilité interne' }, { v: 'exit', l: 'Départ de l’entreprise' }] },
    // Changement simple
    { key: 'who', kind: 'choice', skip: a => a.type !== 'move', ask: () => 'Qui change de rattachement ?', options: (_a, s) => people(s).filter(p => p.managerId && scopeIds(s).includes(p.id) && p.id !== 'journeh').map(p => ({ v: p.id, l: p.name, sub: `${p.title}, avec ${nameOf(s, p.managerId)}` })) },
    { key: 'to', kind: 'choice', skip: a => a.type !== 'move', ask: (a, s) => `Vers quel manager pour ${first(nameOf(s, a.who))} ?`, options: (a, s) => managers(s).concat(people(s).filter(p => s.leaders.includes(p.id) && !managers(s).includes(p))).filter(p => p.id !== a.who && p.id !== people(s).find(x => x.id === a.who)?.managerId).map(p => ({ v: p.id, l: p.name, sub: p.title })) },
    // Commun
    { key: 'date', kind: 'choice', ask: () => 'À quelle date la réorganisation prend-elle effet ?', options: (_a, s) => DATE_OPTS(s) },
    { key: 'comms', kind: 'choice', ask: a => a.how === 'divs' ? 'Je prépare l’annonce pour le fil d’actualité et un message aux équipes concernées ?' : 'Je préviens les managers et les collaborateurs concernés ?', options: () => [{ v: 'oui', l: 'Oui, prépare les messages' }, { v: 'non', l: 'Non, je m’en occupe' }] },
  ],
  summary: (a, s) => {
    const lines: [string, string][] = [];
    const moved = movesOf(a, s);
    if (a.type === 'depart' || a.type === 'suppr') {
      const p0 = people(s).find(p => p.id === a.leaver);
      lines.push([a.type === 'depart' ? 'Départ' : 'Poste supprimé', `${nameOf(s, a.leaver)}, ${p0?.title}`]);
      if (a.how === 'divs') {
        const t = titleFor(a, s);
        [a.lead1, a.lead2].forEach((l: string, i: number) => lines.push([a.divs[i], l === 'ext' ? `${t} ${a.divs[i]} à recruter (position vacante)` : `${nameOf(s, l)}, promu(e) ${t} ${a.divs[i]}`]));
        lines.push(['Équipes', 'Chacun garde son équipe actuelle'], ['Flags RH', 'Leadership position sur les nouveaux postes']);
      } else {
        const byTo: Record<string, string[]> = {};
        Object.entries(moved).forEach(([id, to]) => (byTo[to] = [...(byTo[to] ?? []), nameOf(s, id)]));
        Object.entries(byTo).forEach(([to, l]) => lines.push([`Vers ${nameOf(s, to)}`, l.join(', ')]));
      }
      if (a.type === 'depart') lines.push(['Position', a.seat === 'vacant' ? 'Gardée vacante, recrutement à lancer' : a.seat === 'delete' ? 'Supprimée' : 'Décision plus tard']);
      else lines.push([first(nameOf(s, a.leaver)), a.former === 'exit' ? 'Départ de l’entreprise' : 'Mobilité interne à définir']);
    } else {
      lines.push(['Changement', `${nameOf(s, a.who)} passe de ${nameOf(s, people(s).find(p => p.id === a.who)?.managerId)} à ${nameOf(s, a.to)}`]);
    }
    const ids = Object.keys(moved);
    const forms = s.forms.filter(f => ids.includes(f.person) && (f.selfStatus !== 'termine' || f.mgrStatus !== 'termine')).length;
    if (ids.length) lines.push(['Repris automatiquement', `${forms} formulaire${forms > 1 ? 's' : ''} en cours, les demandes en attente et les objectifs suivent le nouveau manager. Rien à clôturer à la main.`]);
    lines.push(['Date d’effet', fmtDate(a.date)], ['Communication', a.comms === 'oui' ? 'Messages préparés par Orla' : 'Non']);
    return { lines, impacts: reorgImpacts(a, s, moved), cta: s.role === 'hrbp' ? 'Appliquer et informer la DRH' : 'Appliquer la réorganisation', note: 'L’organigramme, les circuits de validation, les formulaires en cours et les droits d’accès des managers sont mis à jour automatiquement.' };
  },
  run: (a, s, act) => {
    if (a.how === 'divs') {
      const t = titleFor(a, s);
      const top = n1Of(s, a.leaver)!;
      const moves: Record<string, string> = {}, titles: Record<string, string> = {}, depts: Record<string, string> = {};
      [a.lead1, a.lead2].forEach((l: string, i: number) => {
        if (l === 'ext') { act.createPositions({ title: `${t} ${a.divs[i]}`, managerId: top, compManagerId: top, dept: a.divs[i], grade: a.promo === 'ok' ? 'G11' : 'G10', leadership: true }, 1, s.role === 'drh' ? 'approved' : true); return; }
        moves[l] = top; titles[l] = `${t} ${a.divs[i]}`; depts[l] = a.divs[i];
        const team = (id: string): Mini[] => reportsOf(s, id).flatMap(p => [p, ...team(p.id)]);
        team(l).forEach(p => (depts[p.id] = a.divs[i]));
        if (!s.leaders.includes(l)) act.toggleLeader(l);
      });
      if (s.leaders.includes(a.leaver)) act.toggleLeader(a.leaver);
      act.applyReorg({ moves, titles, depts, removed: [a.leaver] }, `création de ${a.divs[0]} et ${a.divs[1]}`);
      return `C’est fait. ${a.divs[0]} et ${a.divs[1]} sont créées et rattachées à ${nameOf(s, top)}. Les promotions sont prêtes pour la revue de rémunération.`;
    }
    if (a.type === 'depart' || a.type === 'suppr') {
      const leaver = people(s).find(p => p.id === a.leaver)!;
      const moves = movesOf(a, s);
      act.applyReorg({ moves, removed: a.type === 'depart' || a.former === 'exit' ? [a.leaver] : [] }, a.type === 'depart' ? `départ de ${leaver.name}` : `suppression du poste de ${leaver.name}`);
      if (a.type === 'depart' && a.seat === 'vacant') act.createPositions({ title: leaver.title, managerId: leaver.managerId, compManagerId: leaver.managerId, dept: leaver.dept, location: leaver.location, grade: gradeFor(leaver.title) }, 1, s.role === 'drh' ? 'approved' : true);
      const tos = [...new Set(Object.values(moves))].map(id => first(nameOf(s, id)));
      return `C’est fait. ${Object.keys(moves).length ? `L’équipe rejoint ${tos.join(' et ')}, avec ses formulaires en cours et ses demandes en attente. ` : ''}L’organigramme est à jour.`;
    }
    act.applyReorg({ moves: { [a.who]: a.to } }, `${nameOf(s, a.who)} rejoint l’équipe de ${nameOf(s, a.to)}`);
    return `C’est fait, ${first(nameOf(s, a.who))} est maintenant rattaché(e) à ${nameOf(s, a.to)}. Ses formulaires en cours et ses demandes suivent automatiquement.`;
  },
};

/** Nouveaux rattachements d'une réorganisation (hors création d'entités). */
function movesOf(a: Ans, s: State): Record<string, string> {
  if (a.type === 'move') return a.who && a.to ? { [a.who]: a.to } : {};
  if (!a.leaver || a.how === 'divs') return {};
  const moves: Record<string, string> = {};
  const n1 = n1Of(s, a.leaver)!;
  reportsOf(s, a.leaver).forEach(p => (moves[p.id] = a.how === 'all' ? a.taker : a.how === 'n1' ? n1 : a.split?.includes(p.id) ? a.taker : a.rest ?? n1));
  return moves;
}
const titleFor = (a: Ans, s: State) => { const top = n1Of(s, a.leaver) === 'thomas'; return a.promo === 'ok' ? (top ? 'VP' : 'Head of') : (top ? 'Head of' : 'Lead'); };

export const FLOWS = { position: POSITION, reorg: REORG };

type Msg = { from: 'vela' | 'me'; text: string };

/** preset : réponses déjà connues (ex. le manager crée depuis son organigramme : rattachement connu). Les étapes préremplies sont sautées. */
export function GuidedChat({ flow, onClose, preset }: { flow: 'position' | 'reorg'; onClose: (org?: boolean) => void; preset?: Ans }) {
  const { s, act } = useStore();
  const F = FLOWS[flow];
  const [a, setA] = useState<Ans>(() => preset ? { ...preset, _pre: true } : {});
  const [i, setI] = useState(0);
  const [log, setLog] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [multi, setMulti] = useState<string[] | null>(null);
  const [pair, setPair] = useState<string[] | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const me = people(s).find(p => p.id === ({ hrbp: 'ines', drh: 'helene', rh: 'camille', manager: 'marc' } as Record<string, string>)[s.role]);

  // Prochaine étape non sautée
  const idx = useMemo(() => { let k = i; while (k < F.steps.length && (F.steps[k].skip?.(a, s) || (preset && F.steps[k].key in preset))) k++; return k; }, [i, a]);
  const step = F.steps[idx];
  useEffect(() => {
    if (!step) return;
    setLog(l => [...l, { from: 'vela', text: step.ask(a, s) }]);
    if (step.kind === 'multi') setMulti(step.def?.(a, s) ?? []);
    if (step.kind === 'pair') setPair(step.def?.(a, s) ?? ['', '']);
  }, [idx]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [log, done]);

  const answer = (val: any, label: string) => {
    const extra: Ans = {};
    if (step.key === 'mgr') { const m = people(s).find(p => p.id === val)!; extra.mgrName = m.name; extra.mgrLoc = m.location; }
    setLog(l => [...l, { from: 'me', text: label }]);
    setA(x => ({ ...x, [step.key]: val, ...extra }));
    setText(''); setMulti(null); setPair(null);
    setI(idx + 1);
  };
  const opts = step?.options?.(a, s) ?? [];
  const submitText = () => {
    const t = text.trim(); if (!t) return;
    if (step.kind === 'text') return answer(t, t);
    const hit = opts.find(o => norm(o.l).includes(norm(t)) || norm(t).includes(norm(o.l.split(',')[0])) || norm(t).includes(norm(o.v)));
    if (hit) return answer(hit.v, hit.l);
    setLog(l => [...l, { from: 'me', text: t }, { from: 'vela', text: 'Je n’ai pas reconnu ta réponse. Choisis une des propositions ci-dessous.' }]); setText('');
  };
  const sum = !step && !done ? F.summary(a, s) : null;

  return (
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal gchat" role="dialog" aria-modal="true" aria-label={F.title}>
        <div className="modal-h"><div className="row" style={{ gap: 10 }}><span className="ai-orb sm" aria-hidden="true" /><div><h2 style={{ margin: 0 }}>{F.title}</h2><div className="faint">Avec Orla, en conversation guidée</div></div></div><button className="btn ghost sm" onClick={() => onClose()} aria-label="Fermer">✕</button></div>
        <div className="gchat-b">
          {log.map((m, k) => (
            <div key={k} className={'gmsg ' + m.from}>
              {m.from === 'vela' ? <span className="ai-orb xs" aria-hidden="true" /> : me && <Avatar name={me.name} hue={me.hue} size="sm" />}
              <div className="gbub">{m.text}</div>
            </div>
          ))}
          {sum && (
            <div className="gmsg vela"><span className="ai-orb xs" aria-hidden="true" />
              <div className="gbub gsum">
                <b>Voici le récapitulatif avant de valider :</b>
                <dl>{sum.lines.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl>
                {sum.impacts && <ImpactList items={sum.impacts} />}
                {sum.note && <small className="faint">{sum.note}</small>}
                <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <button className="btn primary sm" disabled={!!(s.config.impactCheck?.block && sum.impacts?.some(x => x.level === 'alerte'))} onClick={() => { const r = F.run(a, s, act); setDone(r); act.toast(F.title + ' : terminé'); }}>{sum.cta}</button>
                  <button className="btn sm" onClick={() => { setA(preset ? { ...preset, _pre: true } : {}); setI(0); setLog([]); setDone(null); }}>Recommencer</button>
                </div>
              </div>
            </div>
          )}
          {done && <div className="gmsg vela"><span className="ai-orb xs" aria-hidden="true" /><div className="gbub">{done}</div></div>}
          <div ref={end} />
        </div>
        <div className="gchat-f">
          {step && step.kind !== 'text' && step.kind !== 'pair' && step.kind !== 'multi' && (
            <div className="gopts">{opts.map(o => <button key={o.v} className={'gopt' + (step.def?.(a, s) === o.v ? ' rec' : '')} onClick={() => answer(o.v, o.l)}><b>{o.l}</b>{o.sub && <small>{o.sub}</small>}</button>)}</div>
          )}
          {step?.kind === 'text' && opts.length > 0 && <div className="gopts">{opts.map(o => <button key={o.v} className="gopt" onClick={() => answer(o.v, o.l)}><b>{o.l}</b></button>)}</div>}
          {step?.kind === 'multi' && multi && (
            <div className="col" style={{ gap: 8 }}>
              <div className="gopts">{opts.map(o => <button key={o.v} className={'gopt' + (multi.includes(o.v) ? ' on' : '')} aria-pressed={multi.includes(o.v)} onClick={() => setMulti(multi.includes(o.v) ? multi.filter(x => x !== o.v) : [...multi, o.v])}><b>{multi.includes(o.v) ? '✓ ' : ''}{o.l}</b>{o.sub && <small>{o.sub}</small>}</button>)}</div>
              <button className="btn primary sm" style={{ alignSelf: 'flex-start' }} onClick={() => answer(multi, multi.length ? opts.filter(o => multi.includes(o.v)).map(o => o.l).join(', ') : 'Personne')}>Valider la sélection</button>
            </div>
          )}
          {step?.kind === 'pair' && pair && (
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <input className="input" style={{ flex: 1, minWidth: 120 }} value={pair[0]} onChange={e => setPair([e.target.value, pair[1]])} aria-label="Première division" />
              <input className="input" style={{ flex: 1, minWidth: 120 }} value={pair[1]} onChange={e => setPair([pair[0], e.target.value])} aria-label="Seconde division" />
              <button className="btn primary sm" disabled={!pair[0] || !pair[1]} onClick={() => answer(pair, `${pair[0]} et ${pair[1]}`)}>Valider</button>
            </div>
          )}
          {step && step.kind !== 'pair' && step.kind !== 'multi' && (
            <form className="row" style={{ gap: 8 }} onSubmit={e => { e.preventDefault(); submitText(); }}>
              <input className="input" style={{ flex: 1 }} value={text} onChange={e => setText(e.target.value)} placeholder={step.placeholder ?? 'Écris ta réponse ou choisis ci-dessus'} aria-label="Ta réponse" />
              <button className="btn primary sm" disabled={!text.trim()}>Envoyer</button>
            </form>
          )}
          {done && <div className="row" style={{ gap: 8 }}><button className="btn primary sm" onClick={() => onClose()}>Fermer</button>{flow === 'reorg' && <button className="btn sm" onClick={() => onClose(true)}>Voir l’organigramme</button>}</div>}
        </div>
      </div>
    </div>
  );
}
