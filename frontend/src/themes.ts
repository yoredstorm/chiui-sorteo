export const themes = {
 classic:{label:'CHIHUI clásico',accent:'#ad7cff',light:'#ff8cba',metal:'#e0b26d',background:'#160f2d',stage:'#2c1d44',colors:['#713bbf','#db408f','#168fa2','#bd822e','#4d60cc','#15977a'],bulbs:['#ffd27a','#fff0c2','#ffb347','#ffe08a'],confetti:['#ffd27a','#ad7cff','#ff6fb5','#5fe3d0','#ffffff','#7aa2ff']},
 christmas:{label:'Navidad',accent:'#61d0a0',light:'#ff8d80',metal:'#eac36c',background:'#10271f',stage:'#173a2b',colors:['#a72d40','#247753','#b87d2c','#315c80','#873847','#4a8e61'],bulbs:['#ff3b45','#3dff8a','#ffd447','#5aa8ff'],confetti:['#e8323f','#2fbf6b','#ffd447','#ffffff','#c9e8ff','#e8323f']},
 halloween:{label:'Halloween',accent:'#ff9a45',light:'#b68bff',metal:'#d68a37',background:'#261526',stage:'#24152e',colors:['#a95116','#7040a1','#306d65','#a13c60','#906221','#5146a5'],bulbs:['#ff8a1f','#b45cff','#8dff4a','#ffb347'],confetti:['#ff8a1f','#9b4dff','#8dff4a','#2a1838','#ffd166','#ff8a1f']},
 birthday:{label:'Cumpleaños',accent:'#ff86c2',light:'#73d9ff',metal:'#f0ba83',background:'#2d1838',stage:'#3a1f4a',colors:['#bc397b','#5569c1','#15908e','#ba6e28','#8a4eba','#37805c'],bulbs:['#ff5fb0','#ffd84a','#4ae3ff','#a77bff'],confetti:['#ff5fb0','#ffd84a','#4ae3ff','#a77bff','#5dff9a','#ff8a4a']}
} as const;
export type ThemeName=keyof typeof themes;
export function validTheme(value:unknown):ThemeName{return typeof value==='string'&&Object.hasOwn(themes,value)?value as ThemeName:'classic'}
