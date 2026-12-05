import { cap } from './claude';

export const DEMO_INTERVIEW = "Très bon entretien avec Leïla. Points forts : elle connaît parfaitement l'optimisation de tournées, elle a mené la refonte du module de planification chez Kardinal, et elle est très structurée dans sa façon de prioriser avec la donnée. Point d'attention : elle n'a pas encore managé de chefs de produit et elle a une autre offre en cours, il faudra aller vite. Je lui mets 5 sur 5. Elle est aujourd'hui à 46 000 euros fixe avec 8 % de variable, chez un éditeur SaaS d'environ 300 personnes. Ses prétentions sont à 50 000 euros. À long terme elle veut devenir Head of Product et encadrer une équipe.";

type Field = { id: string; label: string; type: string; options?: string[] };

export async function structureInterview(transcript: string, fields: Field[]): Promise<{ values: Record<string, string>; via: 'ia' | 'local' }> {
  const sample = await cap('sample');
  if (sample) {
    try {
      const schema = fields.map(f => `"${f.id}": ${f.type === 'liste' ? `un des choix exacts : ${(f.options ?? []).join(' | ')}` : f.type === 'note' ? 'nombre de 1 à 5 en texte' : f.id.includes('variable') ? 'pourcentage en texte, ex "10"' : f.type === 'nombre' ? 'nombre en k€ en texte, ex "60"' : 'texte court en français, phrases complètes'} (${f.label})`).join(',\n');
      const out = await sample.json(`Tu es l'assistant RH d'un SIRH. Voici la dictée brute d'un recruteur après un entretien. Range les informations dans la fiche d'entretien. N'invente rien : laisse une chaîne vide si l'information manque. N'utilise ni tiret long ni astérisques.\n\nRéponds uniquement avec un objet JSON de la forme {\n${schema}\n}\n\nDictée :\n"""${transcript}"""`, { modelTier: 'quick' });
      if (out && typeof out === 'object') {
        const values: Record<string, string> = {};
        for (const f of fields) values[f.id] = String((out as any)[f.id] ?? '');
        return { values, via: 'ia' };
      }
    } catch { /* bascule locale */ }
  }
  return { values: localStructure(transcript, fields), via: 'local' };
}

function localStructure(t: string, fields: Field[]) {
  const sentences = t.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/);
  const pick = (re: RegExp) => sentences.filter(s => re.test(s)).map(s => s.replace(/^(points? forts?|points? d'attention|point de vigilance)\s*:\s*/i, '')).map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');
  const v: Record<string, string> = {};
  for (const f of fields) {
    if (f.id === 'forces') v[f.id] = pick(/point(s)? fort|forces?|très bon|excellent|maîtrise|connaît/i);
    else if (f.id === 'attention') v[f.id] = pick(/attention|vigilance|pas encore|manque|moins|risque|autre offre/i);
    else if (f.id === 'note') { const m = t.match(/(\d)\s*(sur|\/)\s*5/i); v[f.id] = m ? m[1] : ''; }
    else if (f.id === 'pretentions') { const m = t.match(/prétentions?[^.]*?(\d{2,3})\s?(000|k|mille)/i) || t.match(/(\d{2,3})\s?(000|k|mille)/i); v[f.id] = m ? m[1] : ''; }
    else if (f.id === 'remu_actuelle') { const m = t.match(/(?:aujourd.hui|actuellement|gagne|est à)[^.]*?(\d{2,3})\s?(000|k|mille)/i); v[f.id] = m ? m[1] : ''; }
    else if (f.id === 'variable_actuel') { const m = t.match(/(\d{1,2})\s?%\s?(de )?variable/i); v[f.id] = m ? m[1] : ''; }
    else if (f.id === 'employeur') { const m = t.match(/chez (un|une) ([^.,]+)/i); v[f.id] = m ? m[2].charAt(0).toUpperCase() + m[2].slice(1) : ''; }
    else if (f.type === 'liste' && f.id === 'fourchette') { const opts = f.options ?? []; v[f.id] = /(fourchette|budget|bande)[^.]*(pas|trop bas|en dessous|non)/i.test(t) ? opts[2] ?? '' : /(fourchette|budget|bande)[^.]*(ok|d.accord|convient|à l.aise|dans)/i.test(t) || /prétentions?[^.]*\d/i.test(t) ? opts[0] ?? '' : ''; }
    else if (f.id === 'objectif') v[f.id] = pick(/long terme|à terme|ambition|devenir|évoluer/i);
    else v[f.id] = '';
  }
  return v;
}
