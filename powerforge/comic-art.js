/** Event-matched scene art for the battle comic.
 * The eight images in assets/comic/ are AI-generated at author time (reference-preserving edits of the
 * product's own character art). They are chosen only by the KIND of recorded event. They are not made
 * at runtime and do not depict the exact numbers: the combat facts come from the replayed rule log. */
export const SCENES = {
  awaken: 'The colossus rises from the crypt as the creator watches.',
  strike: 'A close-range strike lands on the colossus.',
  guard: 'A layered ward holds against the attack.',
  spell: 'A source ability or fusion surges toward the colossus.',
  hit: 'The colossus strikes back through the ward.',
  sacrifice: 'The bone guardian dies in the creator\'s place.',
  victory: 'The colossus is sealed.',
  defeat: 'The creation falls in the ruined crypt.'
};
export const sceneFor = text => {
  const t = String(text);
  if (/awakens/.test(t)) return 'awaken';
  if (/Victory/.test(t)) return 'victory';
  if (/Defeat/.test(t)) return 'defeat';
  if (/dies in your place/.test(t)) return 'sacrifice';
  if (/Galvanic|Crimson pact|omen interrupts|Rider deals|talisman|layered ward|creates a \d+-point ward|deals \d+ and/.test(t)) return 'spell';
  if (/You strike/.test(t)) return 'strike';
  if (/hits for|blood debt|deadline deals|burn their maker/.test(t)) return 'hit';
  return 'guard';
};
export const artPath = scene => `assets/comic/${scene}.png`;
/** Fetch every scene and return data URIs so an exported comic is one offline file. Returns null if any fetch fails. */
export async function embedScenes(fetchFn = fetch) {
  const out = {};
  try {
    for (const scene of Object.keys(SCENES)) {
      const res = await fetchFn(artPath(scene));
      if (!res.ok) return null;
      const blob = await res.blob();
      out[scene] = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob); });
    }
    return out;
  } catch { return null; }
}
