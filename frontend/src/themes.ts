export const themes = {
 classic:{label:'Chiui clásico',accent:'#ad7cff',light:'#ff8cba',metal:'#e0b26d',background:'#160f2d',colors:['#713bbf','#db408f','#168fa2','#bd822e','#4d60cc','#15977a']},
 christmas:{label:'Navidad',accent:'#61d0a0',light:'#ff8d80',metal:'#eac36c',background:'#10271f',colors:['#a72d40','#247753','#b87d2c','#315c80','#873847','#4a8e61']},
 halloween:{label:'Halloween',accent:'#ff9a45',light:'#b68bff',metal:'#d68a37',background:'#261526',colors:['#a95116','#7040a1','#306d65','#a13c60','#906221','#5146a5']},
 birthday:{label:'Cumpleaños',accent:'#ff86c2',light:'#73d9ff',metal:'#f0ba83',background:'#2d1838',colors:['#bc397b','#5569c1','#15908e','#ba6e28','#8a4eba','#37805c']},
 corporate:{label:'Corporativo',accent:'#71b8ff',light:'#8ae0dc',metal:'#bccada',background:'#101f35',colors:['#315f9e','#307e87','#7662a4','#9a7139','#3c7193','#496d70']}
} as const;
export type ThemeName=keyof typeof themes;
export function validTheme(value:unknown):ThemeName{return typeof value==='string'&&Object.hasOwn(themes,value)?value as ThemeName:'classic'}
