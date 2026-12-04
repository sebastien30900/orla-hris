#!/usr/bin/env python3
"""Génère la priorisation, le CSV d'issues et le script d'import GitHub à partir des fichiers epics/*.md.

Les epics restent la source de vérité : on modifie un fichier d'epic, puis on relance
    python3 tools/build_backlog.py
Aucune dépendance externe.
"""
import csv, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EPICS = {
    '00': 'Socle technique, CI/CD et hébergement', '01': 'Front mobile first et design system',
    '02': 'Identité, SSO et multi tenant', '03': 'Plateforme API, webhooks et événements',
    '04': 'Droits, rôles et périmètres', '05': 'RGPD, sécurité et audit',
    '06': 'Organisation et architecture des emplois', '07': 'Positions et organigramme',
    '08': 'Personnes et dossier salarié', '09': 'Événements RH et historique daté',
    '10': 'Workflows et actions à faire', '11': 'Assistant Vela et passerelle IA', '12': 'Voix',
    '13': 'Accueil, fil social et notifications', '14': 'Recherche globale', '15': 'Reprise de données et imports',
    '16': 'Paramétrage par dialogue et politiques RH', '17': 'Absences et télétravail', '18': 'Export paie et intégrations',
    '19': 'Recrutement', '20': 'Onboarding et offboarding', '21': 'Objectifs', '22': 'Formulaires et campagnes',
    '23': 'Engagement', '24': 'Formation', '25': 'Rémunération', '26': 'Benchmark de rémunération',
    '27': 'Reporting et indicateurs', '28': 'Proactivité IA', '29': 'Montée en gamme grands comptes', '30': 'Livraison continue et nouveautés',
}
LOTS = {
    'R0': 'Fondations techniques', 'R1': 'Socle RH et assistant', 'R2': 'Absences, paie et premiers indicateurs',
    'R3': 'Recrutement et onboarding', 'R4': 'Performance et talents', 'R5': 'Rémunération',
    'R6': 'Pilotage et proactivité avancée', 'R7': 'Grands comptes et souveraineté',
}
PRIO = {'P0': 'Indispensable au lot', 'P1': 'Attendu dans le lot', 'P2': 'Différenciant, peut glisser', 'P3': 'Plus tard'}
SCENARIOS = {'A (2 devs)': 30, 'B (5 devs et demi)': 70, 'C (9 devs)': 120}  # jours d'estimation par mois

HEAD = re.compile(r'^### (VELA-(\d{2})\d{2}) (.+)$')
META = re.compile(r'^Priorité : (P\d) · Lot : (R\d) · Estimation : ([\d.,]+) j · Dépend de : (.+)$')


def parse():
    stories = []
    for f in sorted((ROOT / 'epics').glob('*.md')):
        lines = f.read_text(encoding='utf-8').splitlines()
        cur = None
        for line in lines:
            m = HEAD.match(line)
            if m or line.startswith('## ') or line.startswith('# '):
                if cur: stories.append(cur)
                cur = None
            if m:
                cur = {'id': m.group(1), 'epic': m.group(2), 'title': m.group(3), 'file': f.name, 'body': []}
                continue
            if cur is not None:
                mm = META.match(line)
                if mm and 'prio' not in cur:
                    cur['prio'], cur['lot'] = mm.group(1), mm.group(2)
                    cur['days'] = float(mm.group(3).replace(',', '.'))
                    deps = mm.group(4).strip()
                    cur['deps'] = [] if deps == 'aucune' else [d.strip() for d in deps.split(',')]
                else:
                    cur['body'].append(line)
        if cur: stories.append(cur)
    return stories


def check(stories):
    ids = {s['id'] for s in stories}
    errors, warnings = [], []
    for s in stories:
        if 'prio' not in s: errors.append(f"{s['id']} : ligne Priorité/Lot/Estimation manquante")
        for d in s.get('deps', []):
            if d not in ids: errors.append(f"{s['id']} dépend de {d}, inconnu")
    by = {s['id']: s for s in stories}
    for s in stories:
        for d in s.get('deps', []):
            if d in by and by[d]['lot'] > s['lot']:
                warnings.append(f"{s['id']} ({s['lot']}) dépend de {d} prévu plus tard ({by[d]['lot']})")
    if len(ids) != len(stories): errors.append('identifiants en double')
    return errors, warnings


def order(stories):
    """Tri global : lot, puis priorité, puis ordre topologique des dépendances."""
    by = {s['id']: s for s in stories}
    done, out = set(), []
    def visit(s, stack=()):
        if s['id'] in done: return
        if s['id'] in stack: raise SystemExit(f"cycle de dépendances : {' -> '.join(stack + (s['id'],))}")
        for d in sorted(s['deps'], key=lambda x: (by[x]['lot'], by[x]['prio'], x)):
            if by[d]['lot'] <= s['lot']: visit(by[d], stack + (s['id'],))
        done.add(s['id']); out.append(s)
    for s in sorted(stories, key=lambda s: (s['lot'], s['prio'], s['id'])):
        visit(s)
    # les dépendances tirées d'un lot inférieur restent dans leur lot
    return sorted(out, key=lambda s: (s['lot'], out.index(s)))


def fmt(n):
    return f"{n:g}".replace('.', ',')


def write_priorisation(stories):
    total = sum(s['days'] for s in stories)
    lots = {}
    for s in stories: lots.setdefault(s['lot'], []).append(s)
    L = ['# Priorisation et estimation du backlog', '',
         'Fichier généré par tools/build_backlog.py à partir des epics : ne pas le modifier à la main.', '',
         f"{len(stories)} stories, {len(EPICS)} epics, {fmt(total)} jours de développement estimés.", '',
         '## Principe', '',
         'Le backlog est découpé en lots. Chaque lot livre des modules entiers utilisables par un client, dans l\'ordre validé par Sébastien : socle puis absences, puis recrutement et onboarding, puis performance, puis rémunération.',
         'Dans un lot, P0 est indispensable pour mettre le module en service, P1 est attendu dans le même lot, P2 peut glisser au lot suivant sans bloquer la vente, P3 est pour plus tard.',
         'Un lot peut être mis en production chez un client pilote dès que ses P0 sont terminés.', '',
         '## Synthèse par lot', '',
         '| Lot | Contenu | Stories | P0 | Total | Cumul | Scénario A | Scénario B | Scénario C |',
         '|---|---|---|---|---|---|---|---|---|']
    cum = 0
    for lot in sorted(lots):
        ss = lots[lot]; t = sum(s['days'] for s in ss); p0 = sum(s['days'] for s in ss if s['prio'] == 'P0'); cum += t
        months = [f"{cum / v:.1f} mois".replace('.', ',') for v in SCENARIOS.values()]
        L.append(f"| {lot} | {LOTS[lot]} | {len(ss)} | {fmt(p0)} j | {fmt(t)} j | {fmt(cum)} j | " + ' | '.join(months) + ' |')
    mvp = [s for s in stories if s['lot'] in ('R0', 'R1', 'R2') and s['prio'] == 'P0']
    mvp_days = sum(s['days'] for s in mvp)
    L += ['', f"Chemin le plus court vers un premier client (P0 des lots R0, R1 et R2 : socle, assistant, absences, export paie) : {len(mvp)} stories, {fmt(mvp_days)} jours, soit "
          + ', '.join(f"{(mvp_days / v):.1f} mois en scénario {k}".replace('.', ',') for k, v in SCENARIOS.items()) + '.']
    L += ['', 'Les colonnes Scénario indiquent la date de fin cumulée du lot, en mois depuis le démarrage, pour une capacité de 30, 70 ou 120 jours d\'estimation par mois (voir 06-equipe-budget-hebergement.md). Ajouter 20 % de marge pour les imprévus et la recette avec le client pilote.', '',
          '## Synthèse par epic', '', '| Epic | Nom | Stories | Total |', '|---|---|---|---|']
    for e, name in EPICS.items():
        ss = [s for s in stories if s['epic'] == e]
        L.append(f"| E{e} | {name} | {len(ss)} | {fmt(sum(s['days'] for s in ss))} j |")
    L += ['', '## Backlog complet dans l\'ordre de réalisation', '']
    rank, cum = 0, 0
    for lot in sorted(lots):
        L += [f"### {lot} {LOTS[lot]}", '', '| Rang | Story | Epic | Priorité | Estimation | Cumul | Dépend de |', '|---|---|---|---|---|---|---|']
        for s in lots[lot]:
            rank += 1; cum += s['days']
            link = f"[{s['id']} {s['title']}](epics/{s['file']})"
            L.append(f"| {rank} | {link} | E{s['epic']} | {s['prio']} | {fmt(s['days'])} j | {fmt(cum)} j | {', '.join(s['deps']) or 'aucune'} |")
        L.append('')
    (ROOT / '05-priorisation.md').write_text('\n'.join(L) + '\n', encoding='utf-8')


def write_issues(stories):
    out = ROOT / 'issues'; out.mkdir(exist_ok=True)
    with open(out / 'issues.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['id', 'titre', 'epic', 'lot', 'priorite', 'estimation_jours', 'depend_de', 'fichier'])
        for s in stories:
            w.writerow([s['id'], s['title'], f"E{s['epic']} {EPICS[s['epic']]}", s['lot'], s['prio'], s['days'], ' '.join(s['deps']), f"epics/{s['file']}"])
    payload = []
    for i, s in enumerate(stories, 1):
        body = '\n'.join(s['body']).strip()
        body = (f"Epic : E{s['epic']} {EPICS[s['epic']]}\nLot : {s['lot']} {LOTS[s['lot']]}\nPriorité : {s['prio']} ({PRIO[s['prio']]})\n"
                f"Estimation : {fmt(s['days'])} j\nDépend de : {', '.join(s['deps']) or 'aucune'}\nRang : {i}\n\n{body}\n")
        payload.append({'title': f"{s['id']} {s['title']}", 'body': body,
                        'labels': [f"epic:E{s['epic']}", f"lot:{s['lot']}", f"prio:{s['prio']}", f"est:{fmt(s['days'])}j"],
                        'milestone': f"{s['lot']} {LOTS[s['lot']]}"})
    (out / 'issues.json').write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding='utf-8')


if __name__ == '__main__':
    st = parse()
    errs, warns = check(st)
    for w in warns: print('attention :', w)
    if errs:
        for e in errs: print('erreur :', e)
        sys.exit(1)
    st = order(st)
    write_priorisation(st)
    write_issues(st)
    print(f"{len(st)} stories, {sum(s['days'] for s in st):g} jours")
