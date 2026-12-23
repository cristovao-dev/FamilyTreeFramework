// Marcadores que o Worker preenche na página (src/page/app.js).
// Cada um tem de aparecer exatamente uma vez: o build falha se não for assim.
// O valor depois do comentário é o que a página usa quando é aberta sem Worker.

/** @typedef {'TREE'|'API'|'VER'|'SHARE'|'WHO'|'ME'|'EDITS'|'PERM'|'CONTACT'} MarkerKey */

/** @type {ReadonlyArray<{ key: MarkerKey, text: string }>} */
export const MARKERS = [
  { key: 'TREE', text: '/*TREE*/null' },
  { key: 'API', text: '/*API*/false' },
  { key: 'VER', text: '/*VER*/0' },
  { key: 'SHARE', text: '/*SHARE*/null' },
  { key: 'WHO', text: '/*WHO*/""' },
  { key: 'ME', text: '/*ME*/""' },
  { key: 'EDITS', text: '/*EDITS*/null' },
  { key: 'PERM', text: '/*PERM*/null' },
  { key: 'CONTACT', text: '/*CONTACT*/null' },
];

/** Uma só expressão regular para todos os marcadores: preenche-os numa passagem. */
export const MARKER_RE = /\/\*(TREE|API|VER|SHARE|WHO|ME|EDITS|PERM|CONTACT)\*\/(?:null|false|0|"")/g;
