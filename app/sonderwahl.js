// Vor der Mission: Kommt die Sondereinheit mit, oder bleibt sie zu Hause? Ohne DOM, damit es sich prüfen lässt.
// stelle(stand) stellt den Kader auf und liefert { zustand, reserve }, siehe stelleAuf in regeln/kampagne.js.

/** Stellt auf. Wer daheim bleibt, wartet samt Rang und Erfahrung in der Reserve und kann in dieser Mission nicht fallen. */
export function aufstellung(stand, stelle, einheiten, daheim = false) {
  if (!daheim) return stelle(stand);
  const sonder = u => Boolean(einheiten[u.typ].sonder), { zustand, reserve } = stelle({ ...stand, kader: stand.kader.filter(u => !sonder(u)) });
  return { zustand, reserve: [...reserve, ...stand.kader.filter(sonder).map(u => ({ ...u }))] };
}

/** Die Sondereinheit aus dem Kader, die in dieser Mission antreten würde, sonst null. Nur dann gibt es etwas zu wählen. */
export function waereDabei(stand, stelle, einheiten) {
  const { reserve } = stelle(stand), wartet = [...reserve];
  return stand.kader.filter(u => einheiten[u.typ].sonder).find(u => {
    const i = wartet.findIndex(r => r.typ === u.typ && r.ep === u.ep); if (i >= 0) wartet.splice(i, 1); return i < 0;
  }) ?? null;
}
