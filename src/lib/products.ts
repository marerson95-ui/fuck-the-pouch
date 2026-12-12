// VELO-Sorten mit Nikotingehalt pro Snus (mg), laut Händlerangaben
// (northerner.com, Stand April 2026; galaxus.ch, Abruf Dezember 2026).
// Snus pro Dose: northerner.com/de/velo (Abruf 12.12.2026): „In einer Dose VELO Snus sind
// 20 Beutel enthalten. Dies gilt für die beiden verfügbaren Formate Mini und Slim.“
// Für VELO Zero und Max Mighty nicht einzeln ausgewiesen; dort gilt dieselbe Angabe.
export interface Product {
  name: string
  mg: number
}

export const VELO_PER_CAN = 20

export const VELO: Product[] = [
  { name: 'VELO Simply Spearmint Mini', mg: 4 },
  { name: 'VELO Bright Spearmint Mini', mg: 4 },
  { name: 'VELO Dark Cherry Mini', mg: 4 },
  { name: 'VELO Sour Lime Mini', mg: 4 },
  { name: 'VELO Purple Grape Mini', mg: 6 },
  { name: 'VELO Wintery Watermelon Mini', mg: 6 },
  { name: 'VELO Green Spearmint', mg: 6 },
  { name: 'VELO Tropical Mango 6 mg', mg: 6 },
  { name: 'VELO Ruby Berry', mg: 6 },
  { name: 'VELO Sour Lime', mg: 6 },
  { name: 'VELO Crispy Peppermint Mini', mg: 8 },
  { name: 'VELO Bright Spearmint 8 mg', mg: 8 },
  { name: 'VELO Bright Peppermint', mg: 8 },
  { name: 'VELO Blueberry Ice', mg: 8 },
  { name: 'VELO Lime Flame', mg: 8 },
  { name: 'VELO Blue Raspberry', mg: 8 },
  { name: 'VELO Guava Passionfruit', mg: 8 },
  { name: 'VELO Icy Cherry', mg: 8 },
  { name: 'VELO Mango Ice', mg: 8 },
  { name: 'VELO Coconut Lime', mg: 8 },
  { name: 'VELO Guava Jalapeño', mg: 8 },
  { name: 'VELO Dark Blackcurrant', mg: 8 },
  { name: 'VELO Shift Cool Peppermint', mg: 8 },
  { name: 'VELO Shift Hot Peach', mg: 8 },
  { name: 'VELO Shift Hot Spearmint', mg: 8 },
  { name: 'VELO Shift Hot Dragonfruit', mg: 8 },
  { name: 'VELO Shift Hot Grape', mg: 8 },
  { name: 'VELO Crispy Peppermint', mg: 10 },
  { name: 'VELO Purple Grape', mg: 10 },
  { name: 'VELO Zesty Elderflower', mg: 10 },
  { name: 'VELO Salty Liquorice', mg: 10 },
  { name: 'VELO Mango Flame', mg: 10 },
  { name: 'VELO Freezing Peppermint 10,9 mg', mg: 10.9 },
  { name: 'VELO Freeze X-Strong', mg: 10.9 },
  { name: 'VELO Peppermint Storm', mg: 10.9 },
  { name: 'VELO Orange Spark', mg: 10.9 },
  { name: 'VELO Freezing Peppermint 14 mg', mg: 14 },
  { name: 'VELO Tropical Mango 14 mg', mg: 14 },
  { name: 'VELO Bright Spearmint 14 mg', mg: 14 },
  { name: 'VELO Freezing Peppermint 17 mg', mg: 17 },
  { name: 'VELO Max Mighty', mg: 17 },
  { name: 'VELO Zero (nikotinfrei)', mg: 0 },
]
