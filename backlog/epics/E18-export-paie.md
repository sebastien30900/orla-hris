# E18 Export paie et intégrations

Lot : R2. Vela ne fait pas la paie, il l'alimente sans erreur. Livré avec les absences, car un client ne peut pas utiliser les absences sans les envoyer en paie.

### VELA-1801 Constructeur d'export avec transformations
Priorité : P0 · Lot : R2 · Estimation : 8 j · Dépend de : VELA-0304, VELA-0905

En tant qu'Admin HRIS, je construis un export pour mon logiciel de paie : je choisis les champs, je définis des transformations simples (concaténation, correspondance de codes, format de date, montant), et je vois un aperçu sur des données réelles.

Critères d'acceptation
- Définition déclarative versionnée (source, champs, transformations, format CSV ou JSON, séparateur, encodage).
- Modèles prêts pour les logiciels de paie courants en France et au Royaume-Uni, à adapter.
- Proposé par Vela à partir d'un exemple de fichier attendu (« voici le format que veut mon prestataire »).

Début de code
```ts
const Transform = z.discriminatedUnion('op', [
  z.object({ op: z.literal('concat'), fields: z.array(z.string()), sep: z.string().default(' ') }),
  z.object({ op: z.literal('map'), field: z.string(), table: z.record(z.string(), z.string()), default: z.string().optional() }),
  z.object({ op: z.literal('date'), field: z.string(), format: z.string() }),           // ex. DD/MM/YYYY
  z.object({ op: z.literal('amount'), field: z.string(), decimals: z.number(), decimalSep: z.enum(['.', ',']) }),
]);
const ExportDef = z.object({ name: z.string(), source: z.enum(['employees','absences','changes']),
  columns: z.array(z.object({ header: z.string(), from: z.union([z.string(), Transform]) })), format: z.enum(['csv','json']) });
```

Conseils dev
- Moteur de transformation pur et testé unitairement, sans accès base : il reçoit des lignes et rend des lignes.

### VELA-1802 Envoi par SFTP ou API, planifié ou sur événement
Priorité : P0 · Lot : R2 · Estimation : 4 j · Dépend de : VELA-1801, VELA-0007

En tant qu'Admin HRIS, je programme l'export mensuel (le 20 à 18 h) ou l'envoi à chaque changement, vers le SFTP du prestataire ou son API.

Critères d'acceptation
- Connexions SFTP par clé, secrets dans le gestionnaire de secrets ; historique des envois avec fichier archivé.
- Mode delta (changements depuis le dernier envoi, à date d'effet) et mode complet.

Début de code
```ts
import SftpClient from 'ssh2-sftp-client';
const sftp = new SftpClient(); await sftp.connect({ host, username, privateKey });
await sftp.put(Buffer.from(csv, 'utf8'), `/in/vela_${period}.csv`); await sftp.end();
```

Conseils dev
- Les intégrations sont simulées dans la maquette ; ici, prévoir un serveur SFTP de test dans docker compose.

### VELA-1803 Contrôle de Vela avant chaque export
Priorité : P1 · Lot : R2 · Estimation : 4 j · Dépend de : VELA-1801, VELA-1101

En tant que gestionnaire de paie, je veux que Vela relise l'export avant envoi et signale les anomalies probables (salaire qui double, IBAN changé la veille, absence non validée, entrée sans contrat).

Critères d'acceptation
- Règles déterministes d'abord, puis résumé des écarts par le niveau standard ; envoi bloqué ou confirmé selon l'option.

Début de code
```sql
select e.employment_id from export_lines e join previous_export p using (employment_id)
where e.base_salary > p.base_salary * 1.3; -- hausse de plus de 30 % : à vérifier
```

Conseils dev
- L'IA explique, les règles décident : aucune ligne n'est bloquée sur la seule base d'une intuition du modèle.

### VELA-1804 Variables de paie du mois
Priorité : P0 · Lot : R2 · Estimation : 4 j · Dépend de : VELA-1703, VELA-1801

En tant que gestionnaire de paie, je veux les absences validées du mois et les changements contractuels, dans le format de mon logiciel, à la date de clôture.

Critères d'acceptation
- Période de paie paramétrable, absences à cheval découpées par mois, régularisations des modifications après clôture.

Début de code
```sql
select employment_id, type_code, greatest(start_date, :month_start) as d1, least(end_date, :month_end) as d2
from absence.absence where status = 'approved' and daterange(start_date, end_date, '[]') && daterange(:month_start, :month_end, '[]');
```

Conseils dev
- Une absence validée après la clôture part en régularisation le mois suivant, avec un indicateur.
