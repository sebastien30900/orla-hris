#!/usr/bin/env python3
"""Generates the prioritization document, the issues CSV and the GitHub import data from the epics/*.md files.

The epics remain the source of truth: edit an epic file, then run again
    python3 tools/build_backlog.py
No external dependencies.
"""
import csv, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EPICS = {
    '00': 'Technical foundation', '01': 'Mobile-first front end and design system',
    '02': 'Identity, SSO and multi-tenancy', '03': 'API platform, webhooks and events',
    '04': 'Roles, permissions and scopes', '05': 'GDPR, security and audit',
    '06': 'Organization and jobs', '07': 'Positions and org chart',
    '08': 'People and employee file', '09': 'HR events',
    '10': 'Workflows and action items', '11': 'Vela assistant and AI', '12': 'Voice',
    '13': 'Home and notifications', '14': 'Search', '15': 'Imports',
    '16': 'Settings', '17': 'Time off and remote work', '18': 'Payroll export',
    '19': 'Recruiting', '20': 'Onboarding and offboarding', '21': 'Objectives', '22': 'Forms and reviews',
    '23': 'Engagement', '24': 'Learning', '25': 'Compensation', '26': 'Compensation benchmark',
    '27': 'Reporting', '28': 'Proactivity', '29': 'Enterprise', '30': 'Continuous delivery and release notes',
    '31': 'Free plan, anti-abuse and product protection', '32': 'Skills and internal mobility',
}
LOTS = {
    'R0': 'Foundations', 'R1': 'Core HR and assistant', 'R2': 'Time off, payroll and first KPIs',
    'R3': 'Recruiting and onboarding', 'R4': 'Performance and talent', 'R5': 'Compensation',
    'R6': 'Analytics and proactivity', 'R7': 'Enterprise',
}
PRIO = {'P0': 'Required for the release', 'P1': 'Expected in the release', 'P2': 'Differentiator, can slip', 'P3': 'Later'}
# Share of the classic estimate that remains when senior devs work with an AI coding assistant.
# Code writing compresses a lot; review, security, legal rules, real-data testing and operations much less.
AI_FACTOR_GROUPS = {
    0.4: ['01', '06', '07', '08', '09', '10', '13', '14', '15', '16', '19', '20', '21', '22', '23', '24', '27', '32'],  # screens, CRUD, API
    0.55: ['00', '03', '04', '11', '12', '17', '25', '26', '28', '30'],  # domain rules, AI, platform
    0.75: ['02', '05', '18', '29', '31'],  # identity, security, compliance, payroll, abuse
}
AI_FACTOR = {e: f for f, es in AI_FACTOR_GROUPS.items() for e in es}


def ai_days(s):
    return max(0.5, round(s['days'] * AI_FACTOR[s['epic']] * 2) / 2)


SCENARIOS = {'A (2 devs)': 30, 'B (5.5 devs)': 70, 'C (9 devs)': 120}  # estimate days per month

HEAD = re.compile(r'^### (VELA-(\d{2})\d{2}) (.+)$')
META = re.compile(r'^Priority: (P\d) · Release: (R\d) · Estimate: ([\d.,]+) d · Depends on: (.+)$')
# Old French format, still accepted while the epics are being translated.
META_FR = re.compile(r'^Priorité : (P\d) · Lot : (R\d) · Estimation : ([\d.,]+) j · Dépend de : (.+)$')
NO_DEPS = {'none', 'aucune'}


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
                mm = META.match(line) or META_FR.match(line)
                if mm and 'prio' not in cur:
                    cur['prio'], cur['lot'] = mm.group(1), mm.group(2)
                    cur['days'] = float(mm.group(3).replace(',', '.'))
                    deps = mm.group(4).strip()
                    cur['deps'] = [] if deps in NO_DEPS else [d.strip() for d in deps.split(',')]
                else:
                    cur['body'].append(line)
        if cur: stories.append(cur)
    return stories


def check(stories):
    ids = {s['id'] for s in stories}
    errors, warnings = [], []
    for s in stories:
        if 'prio' not in s: errors.append(f"{s['id']}: missing Priority/Release/Estimate line")
        for d in s.get('deps', []):
            if d not in ids: errors.append(f"{s['id']} depends on {d}, which is unknown")
    by = {s['id']: s for s in stories}
    for s in stories:
        for d in s.get('deps', []):
            if d in by and by[d]['lot'] > s['lot']:
                warnings.append(f"{s['id']} ({s['lot']}) depends on {d}, planned later ({by[d]['lot']})")
    if len(ids) != len(stories): errors.append('duplicate identifiers')
    return errors, warnings


def order(stories):
    """Global sort: release, then priority, then topological order of dependencies."""
    by = {s['id']: s for s in stories}
    done, out = set(), []
    def visit(s, stack=()):
        if s['id'] in done: return
        if s['id'] in stack: raise SystemExit(f"dependency cycle: {' -> '.join(stack + (s['id'],))}")
        for d in sorted(s['deps'], key=lambda x: (by[x]['lot'], by[x]['prio'], x)):
            if by[d]['lot'] <= s['lot']: visit(by[d], stack + (s['id'],))
        done.add(s['id']); out.append(s)
    for s in sorted(stories, key=lambda s: (s['lot'], s['prio'], s['id'])):
        visit(s)
    # dependencies pulled from an earlier release stay in their own release
    return sorted(out, key=lambda s: (s['lot'], out.index(s)))


def fmt(n):
    return f"{n:g}"


def write_prioritization(stories):
    total = sum(s['days'] for s in stories)
    total_ai = sum(ai_days(s) for s in stories)
    lots = {}
    for s in stories: lots.setdefault(s['lot'], []).append(s)
    L = ['# Backlog prioritization and estimates', '',
         'File generated by tools/build_backlog.py from the epics: do not edit it by hand.', '',
         f"{len(stories)} stories, {len(EPICS)} epics, {fmt(total)} estimated development days with a classic team, {fmt(total_ai)} days with senior devs working with an AI coding assistant.", '',
         '## Approach', '',
         'The backlog is split into releases. Each release ships complete modules a customer can use, in the order approved by Sébastien: core first, then time off, then recruiting and onboarding, then performance, then compensation.',
         'Within a release, P0 is required to put the module into service, P1 is expected in the same release, P2 can slip to the next release without blocking sales, P3 is for later.',
         'A release can go to production at a pilot customer as soon as its P0 stories are done.', '',
         '## Two estimates per story', '',
         'Estimate is a classic estimate (a senior developer without AI help). With AI assumes senior developers working with an AI coding assistant: it applies a factor by epic, 0.4 for screens, CRUD and API work, 0.55 for domain rules, AI and platform work, 0.75 for identity, security, compliance, payroll and anti-abuse work, where human review, testing on real data and audits compress little. The factors are a starting hypothesis: measure the real ratio on the first release and adjust AI_FACTOR_GROUPS in tools/build_backlog.py.', '',
         '## Summary by release', '',
         '| Release | Content | Stories | P0 | Total | With AI | Cumulative | Cumulative with AI | Scenario A | Scenario B | Scenario C | Scenario A with AI | Scenario B with AI |',
         '|---|---|---|---|---|---|---|---|---|---|---|---|---|']
    cum = cum_ai = 0
    for lot in sorted(lots):
        ss = lots[lot]; t = sum(s['days'] for s in ss); p0 = sum(s['days'] for s in ss if s['prio'] == 'P0'); cum += t
        ta = sum(ai_days(s) for s in ss); cum_ai += ta
        months = [f"{cum / v:.1f} months" for v in SCENARIOS.values()]
        months_ai = [f"{cum_ai / v:.1f} months" for v in list(SCENARIOS.values())[:2]]
        L.append(f"| {lot} | {LOTS[lot]} | {len(ss)} | {fmt(p0)} d | {fmt(t)} d | {fmt(ta)} d | {fmt(cum)} d | {fmt(cum_ai)} d | " + ' | '.join(months + months_ai) + ' |')
    mvp = [s for s in stories if s['lot'] in ('R0', 'R1', 'R2') and s['prio'] == 'P0']
    mvp_days = sum(s['days'] for s in mvp)
    L += ['', f"Shortest path to a first customer (P0 stories of releases R0, R1 and R2: foundation, assistant, time off, payroll export): {len(mvp)} stories, {fmt(mvp_days)} days, that is "
          + ', '.join(f"{(mvp_days / v):.1f} months in scenario {k}" for k, v in SCENARIOS.items()) + '.',
          '', f"With AI: {fmt(sum(ai_days(s) for s in mvp))} days, that is "
          + ', '.join(f"{(sum(ai_days(s) for s in mvp) / v):.1f} months in scenario {k}" for k, v in SCENARIOS.items()) + '.']
    L += ['', 'The Scenario columns give the cumulative end date of each release, in months from kickoff, for a capacity of 30, 70 or 120 estimate days per month (see 06-team-budget-hosting.md). Add a 20 % buffer for the unexpected and for acceptance testing with the pilot customer.', '',
          '## Summary by epic', '', '| Epic | Name | Stories | Total | With AI |', '|---|---|---|---|---|']
    for e, name in EPICS.items():
        ss = [s for s in stories if s['epic'] == e]
        L.append(f"| E{e} | {name} | {len(ss)} | {fmt(sum(s['days'] for s in ss))} d | {fmt(sum(ai_days(s) for s in ss))} d |")
    L += ['', '## Full backlog in delivery order', '']
    rank, cum = 0, 0
    for lot in sorted(lots):
        L += [f"### {lot} {LOTS[lot]}", '', '| Rank | Story | Epic | Priority | Estimate | With AI | Cumulative | Depends on |', '|---|---|---|---|---|---|---|---|']
        for s in lots[lot]:
            rank += 1; cum += s['days']
            link = f"[{s['id']} {s['title']}](epics/{s['file']})"
            L.append(f"| {rank} | {link} | E{s['epic']} | {s['prio']} | {fmt(s['days'])} d | {fmt(ai_days(s))} d | {fmt(cum)} d | {', '.join(s['deps']) or 'none'} |")
        L.append('')
    (ROOT / '05-prioritization.md').write_text('\n'.join(L) + '\n', encoding='utf-8')


def write_issues(stories):
    out = ROOT / 'issues'; out.mkdir(exist_ok=True)
    with open(out / 'issues.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['id', 'title', 'epic', 'release', 'priority', 'estimate_days', 'estimate_days_with_ai', 'depends_on', 'file'])
        for s in stories:
            w.writerow([s['id'], s['title'], f"E{s['epic']} {EPICS[s['epic']]}", s['lot'], s['prio'], s['days'], ai_days(s), ' '.join(s['deps']), f"epics/{s['file']}"])
    payload = []
    for i, s in enumerate(stories, 1):
        body = '\n'.join(s['body']).strip()
        body = (f"Epic: E{s['epic']} {EPICS[s['epic']]}\nRelease: {s['lot']} {LOTS[s['lot']]}\nPriority: {s['prio']} ({PRIO[s['prio']]})\n"
                f"Estimate: {fmt(s['days'])} d (with AI: {fmt(ai_days(s))} d)\nDepends on: {', '.join(s['deps']) or 'none'}\nRank: {i}\n\n{body}\n")
        payload.append({'title': f"{s['id']} {s['title']}", 'body': body,
                        'labels': [f"epic:E{s['epic']}", f"release:{s['lot']}", f"priority:{s['prio']}", f"estimate:{fmt(s['days'])}d"],
                        'milestone': f"{s['lot']} {LOTS[s['lot']]}"})
    (out / 'issues.json').write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding='utf-8')


if __name__ == '__main__':
    st = parse()
    errs, warns = check(st)
    for w in warns: print('warning:', w)
    if errs:
        for e in errs: print('error:', e)
        sys.exit(1)
    st = order(st)
    write_prioritization(st)
    write_issues(st)
    print(f"{len(st)} stories, {sum(s['days'] for s in st):g} days, {sum(ai_days(s) for s in st):g} days with AI")
