import React from 'react';

const INFO: Record<string, [string, string[]]> = {
  'soon-absences': ['Absences', ['Compteurs créés en administration, alimentés par des règles, avec prorata de présence', 'Validation en quelques clics et calendrier d’équipe pour le manager', 'Vue claire des congés acquis et restants pour le salarié']],
  'soon-formation': ['Formation', ['E-learning généré par Vela à partir de documents ou d’un prompt, au format SCORM éditable', 'Quiz avec plusieurs mécaniques de jeu', 'Diffusion selon l’organisation, le poste, le statut manager ou un événement (embauche, promotion)', 'Événements à distance avec lien Zoom, Teams ou Meet, inscriptions et liste d’attente']],
  'soon-performance': ['Performance', ['Constructeur de formulaires : notation, texte, choix multiples, objectifs (titre, description, %, KPI)', 'Campagnes ou envoi déclenché par un événement ou une date', 'Rapport sur les objectifs']],
  'soon-remuneration': ['Rémunération', ['Revue de rémunération avec workflow d’approbation paramétrable', 'Propositions du manager, du compensation manager et du RH : augmentation, bonus, prime exceptionnelle', 'Executive review pendant la campagne']],
  'soon-engagement': ['Engagement', ['Fil d’actualité avec photos, anniversaires et notifications', 'Pulses et questionnaires paramétrables', 'Synthèse des commentaires par Vela']],
  'soon-reporting': ['Reporting et exports', ['Tableau de bord par défaut, interrogeable par la voix', 'Filtre par manager avec ses N-n et exceptions', 'Exports Excel : arrivées, départs, données orga (avec inactifs), rémunération, données personnelles par onglet, statut des formulaires, objectifs']],
};

export function Soon({ id }: { id: string }) {
  const [t, list] = INFO[id] ?? ['Module', []];
  return (
    <>
      <div className="page-h"><div><div className="eyebrow">Prochain lot</div><h1>{t}</h1><p className="muted">Ce module arrive dans un prochain lot de la maquette. Voici ce qu’il couvrira.</p></div></div>
      <div className="card"><ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.9 }}>{list.map(x => <li key={x}>{x}</li>)}</ul></div>
    </>
  );
}
