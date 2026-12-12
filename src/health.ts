// Alle Gesundheitsaussagen mit Primärquellen. Keine eigenen Schätzungen ohne Kennzeichnung.
import type { IconName } from './components/Icon'

export interface Source {
  id: string
  label: string
  url: string
}

export const SOURCES: Record<string, Source> = {
  antoniewicz: {
    id: 'antoniewicz',
    label: 'Antoniewicz L. et al. (2018). Brief exposure to Swedish snus causes divergent vascular responses in healthy male and female volunteers. PLoS ONE 13(4): e0195493.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5905986/',
  },
  benowitz: {
    id: 'benowitz',
    label: 'Benowitz N.L., Hukkanen J., Jacob P. (2009). Nicotine chemistry, metabolism, kinetics and biomarkers. Handbook of Experimental Pharmacology 192: 29–60.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2953858/',
  },
  hughes: {
    id: 'hughes',
    label: 'Hughes J.R. (2007). Effects of abstinence from tobacco: valid symptoms and time course. Nicotine & Tobacco Research 9(3): 315–327.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/17365764/',
  },
  piper: {
    id: 'piper',
    label: 'Piper M.E. et al. (2011). Tobacco withdrawal components and their relations with cessation success. Psychopharmacology 216(4): 569–578.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3139774/',
  },
  gudnadottir: {
    id: 'gudnadottir',
    label: 'Gudnadóttir A.Ý. et al. (2017). An investigation on the use of snus and its association with respiratory and sleep-related symptoms. BMJ Open 7: e015486.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5730007/',
  },
  kallischnigg: {
    id: 'kallischnigg',
    label: 'Kallischnigg G., Weitkunat R., Lee P.N. (2008). Systematic review of the relation between smokeless tobacco and non-neoplastic oral diseases in Europe and the United States. BMC Oral Health 8: 13.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2390522/',
  },
  carlsson: {
    id: 'carlsson',
    label: 'Carlsson S. et al. (2017). Smokeless tobacco (snus) is associated with an increased risk of type 2 diabetes: results from five pooled cohorts. Journal of Internal Medicine. DOI 10.1111/joim.12592.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/28164394/',
  },
  arefalk: {
    id: 'arefalk',
    label: 'Arefalk G. et al. (2014). Discontinuation of smokeless tobacco and mortality risk after myocardial infarction. Circulation. DOI 10.1161/CIRCULATIONAHA.113.007252.',
    url: 'https://doi.org/10.1161/CIRCULATIONAHA.113.007252',
  },
  geijerstam: {
    id: 'geijerstam',
    label: 'Geijerstam P. et al. (2025). Cardiovascular and metabolic changes following 12 weeks of tobacco and nicotine pouch cessation: a Swedish cohort study. Harm Reduction Journal. DOI 10.1186/s12954-025-01195-y.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12001473/',
  },
}

// Zusätzliche Quellen für den Einstieg („Ausgangspunkt“)
Object.assign(SOURCES, {
  mallock: {
    id: 'mallock',
    label: 'Mallock-Ohnesorg N. et al. (2024). Small pouches, but high nicotine doses – nicotine delivery and acute effects after use of tobacco-free nicotine pouches. Frontiers in Pharmacology 15: 1392027.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11150668/',
  },
  lunell: {
    id: 'lunell',
    label: 'Lunell E. et al. (2020). Pharmacokinetic comparison of a novel non-tobacco-based nicotine pouch (ZYN) with conventional, tobacco-based Swedish snus and American moist snuff. Nicotine & Tobacco Research 22(10): 1757–1763.',
    url: 'https://doi.org/10.1093/ntr/ntaa068',
  },
  nci13: {
    id: 'nci13',
    label: 'National Cancer Institute (2001). Risks Associated with Smoking Cigarettes with Low Machine-Measured Yields of Tar and Nicotine. Smoking and Tobacco Control Monograph No. 13.',
    url: 'https://cancercontrol.cancer.gov/brp/tcrb/monographs/monograph-13',
  },
  // Methodik der App (Stufenplan, Taktung, Selbstbeobachtung)
  lindson2019: {
    id: 'lindson2019',
    label: 'Lindson N., Klemperer E., Hong B., Ordóñez-Mena J.M., Aveyard P. (2019). Smoking reduction interventions for smoking cessation. Cochrane Database of Systematic Reviews CD013183. Schrittweise Reduktion vs. abruptes Aufhören: RR 1,01 (95 % KI 0,87–1,17), 22 Studien, n = 9 219, moderate Evidenz.',
    url: 'https://www.cochrane.org/CD013183/TOBACCO_which-way-quit-smoking-cutting-down-first-or-quitting-all-once',
  },
  cinciripini1995: {
    id: 'cinciripini1995',
    label: 'Cinciripini P.M. et al. (1995). The effects of smoking schedules on cessation outcome. Journal of Consulting and Clinical Psychology 63(3): 388–399. Geplante, zunehmende Abstände: 44 % abstinent nach 1 Jahr vs. 18 % bei ungeplanter Reduktion.',
    url: 'https://quittingschedule.mdanderson.org/Pdf/Smoking_1995.pdf',
  },
  michie2009: {
    id: 'michie2009',
    label: 'Michie S. et al. (2009). Effective techniques in healthy eating and physical activity interventions: a meta-regression. Health Psychology 28(6): 690–701. Selbstbeobachtung kombiniert mit Zielsetzung und Feedback am wirksamsten.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/19916637/',
  },
} satisfies Record<string, Source>)

export interface Milestone {
  hours: number
  title: string
  text: string
  sources: string[]
  derived?: boolean // aus Studienwerten abgeleitet (Rechnung), nicht direkt gemessen
}

/** Zeitpunkte ab dem letzten Snus */
export const MILESTONES: Milestone[] = [
  {
    hours: 1.25,
    title: 'Akuter Puls- und Blutdruckanstieg vorbei',
    text: 'In einer kontrollierten Studie stiegen Puls und Blutdruck innerhalb von 5 Minuten nach dem Einlegen eines Snus an und blieben über die gesamte Messdauer (45 Min. Snus + 30 Min. danach) erhöht. Jeder nicht genommene Snus erspart diese Phase.',
    sources: ['antoniewicz'],
  },
  {
    hours: 10,
    title: 'Nikotin im Blut weitgehend abgebaut',
    text: 'Die Halbwertszeit von Nikotin im Blut beträgt im Mittel rund 2 Stunden. Nach etwa 5 Halbwertszeiten (≈ 10 Std.) sind rechnerisch über 95 % abgebaut.',
    sources: ['benowitz'],
    derived: true,
  },
  {
    hours: 80,
    title: 'Abbauprodukt Cotinin weitgehend ausgeschieden',
    text: 'Cotinin, das Hauptabbauprodukt von Nikotin, hat eine Halbwertszeit von rund 16 Stunden. Nach etwa 5 Halbwertszeiten (≈ 3–4 Tage) ist es rechnerisch zu über 95 % abgebaut.',
    sources: ['benowitz'],
    derived: true,
  },
  {
    hours: 24 * 7,
    title: 'Höhepunkt der Entzugssymptome überschritten',
    text: 'Gesicherte Entzugssymptome (Reizbarkeit, Unruhe, Angst, gedrückte Stimmung, Konzentrationsprobleme, Schlafstörungen) erreichen ihren Höhepunkt typischerweise in der ersten Woche. Das Verlangen (Craving) sinkt nach dem Stopp-Tag deutlich und lag in einer Studie nach rund 10 Tagen wieder auf oder unter dem Ausgangsniveau. Hinweis: Diese Daten stammen aus Studien mit Rauchern; für Snus allein ist der Verlauf nicht gesondert untersucht.',
    sources: ['hughes', 'piper'],
  },
  {
    hours: 24 * 14,
    title: 'Mundschleimhaut erholt sich sichtbar',
    text: 'Snus-typische Schleimhautveränderungen an der Einlegestelle gelten als rückbildungsfähig. In Studien zeigte sich nach Absetzen bereits innerhalb von etwa zwei Wochen eine deutliche Besserung.',
    sources: ['kallischnigg'],
  },
  {
    hours: 24 * 28,
    title: 'Entzugssymptome typischerweise abgeklungen',
    text: 'Entzugssymptome dauern laut systematischer Übersicht (Studien mit Rauchern) in der Regel 2–4 Wochen. Auch der Schlaf, der zu Beginn durch häufigeres Aufwachen gestört sein kann, normalisiert sich in diesem Zeitraum meist wieder.',
    sources: ['hughes'],
  },
  {
    hours: 24 * 42,
    title: 'Schleimhautveränderungen meist abgeheilt',
    text: 'In einer Studie mit Nutzern von rauchfreiem Tabak (USA, nicht ausschliesslich Snus) waren die Veränderungen 6 Wochen nach Ende des Konsums bei 97 % vollständig abgeheilt.',
    sources: ['kallischnigg'],
  },
  {
    hours: 24 * 84,
    title: '12 Wochen: Gewicht und Blutdruck im Blick behalten',
    text: 'In einer schwedischen Studie (n = 33) stiegen nach 12 Wochen ohne Snus/Nikotinbeutel das Gewicht im Mittel um 1,8 kg und der systolische Blutdruck um 3,7 mmHg; der Ruhepuls zu Hause änderte sich nicht signifikant (−0,6 Schläge/Min.). Bewegung und Ernährung lohnen sich in dieser Phase besonders.',
    sources: ['geijerstam'],
  },
]

export interface Fact {
  title: string
  icon: IconName
  text: string
  sources: string[]
}

export const FACTS: Fact[] = [
  {
    icon: 'activity',
    title: 'Puls',
    text: 'Snus erhöht den Puls akut: In einer randomisierten, placebokontrollierten Studie stieg er bei Frauen im Mittel um 11,9 Schläge/Min., bei Männern um 4,2 Schläge/Min. (bei Männern statistisch nicht signifikant). Weniger Snus bedeutet weniger solcher Phasen am Tag. Ein dauerhaft niedrigerer Ruhepuls nach dem Aufhören liess sich in einer 12-Wochen-Studie dagegen nicht nachweisen.',
    sources: ['antoniewicz', 'geijerstam'],
  },
  {
    icon: 'heart',
    title: 'Blutdruck',
    text: 'Systolischer und diastolischer Blutdruck steigen nach dem Einlegen eines Snus innerhalb von 5 Minuten an. Nach dem Aufhören wurde in einer kleinen Studie über 12 Wochen ein leichter Anstieg des systolischen Ruheblutdrucks (+3,7 mmHg) beobachtet, parallel zu einer Gewichtszunahme.',
    sources: ['antoniewicz', 'geijerstam'],
  },
  {
    icon: 'moon',
    title: 'Schlaf',
    text: 'In einer Bevölkerungsstudie mit über 26 000 Personen in Schweden hatten aktuelle Snus-Nutzer häufiger Einschlafprobleme (Odds Ratio 1,76), schnarchten häufiger (1,41) und waren häufiger tagsüber schläfrig (1,18), aber seltener Durchschlafprobleme (0,74). Es handelt sich um eine Querschnittsstudie, Ursache und Wirkung sind damit nicht bewiesen. Beim Aufhören kann der Schlaf in den ersten Wochen vorübergehend schlechter werden (Entzug).',
    sources: ['gudnadottir', 'hughes'],
  },
  {
    icon: 'bolt',
    title: 'Stoffwechsel / Typ-2-Diabetes',
    text: 'In fünf zusammengefassten schwedischen Kohorten (54 531 Männer) stieg das Diabetes-Risiko mit der Menge: 5–6 Dosen pro Woche HR 1,42, ab 7 Dosen HR 1,68, je zusätzlicher Dose pro Woche +8 %. Bei ehemaligen Nutzern zeigte sich kein erhöhtes Risiko. Reduktion senkt also die Menge, die mit dem Risiko verknüpft ist (Beobachtungsstudie).',
    sources: ['carlsson'],
  },
  {
    icon: 'heart',
    title: 'Herz',
    text: 'Bei 2 474 schwedischen Snus-Nutzern nach einem Herzinfarkt war die Sterblichkeit bei denjenigen, die aufhörten, etwa halb so hoch wie bei Weiterkonsumierenden (9,7 vs. 18,7 Todesfälle pro 1 000 Personenjahre).',
    sources: ['arefalk'],
  },
  {
    icon: 'leaf',
    title: 'Mundschleimhaut',
    text: 'Snus-typische Schleimhautveränderungen gelten als rückbildungsfähig: Ehemalige Nutzer zeigten in Übersichtsarbeiten keinen klaren Zusammenhang mehr, und in einer Langzeitbeobachtung waren die Veränderungen bei 94 % der Aufhörenden verschwunden.',
    sources: ['kallischnigg'],
  },
]

export const DISCLAIMER =
  'Diese Informationen fassen veröffentlichte Studien zusammen und ersetzen keine ärztliche Beratung. Studienergebnisse sind Mittelwerte von Gruppen; dein persönlicher Verlauf kann abweichen.'
