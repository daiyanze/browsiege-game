// What the page says where the look of a card table is chosen, in the five languages of the website.
import type { Cloth, Wood } from './table';

export interface TableWords { style: string; view: string; flat: string; tilt: string; cloth: string; frame: string; cloths: Record<Cloth, string>; woods: Record<Wood, string> }
export const TABLE_WORDS: Record<'zh' | 'en' | 'fr' | 'de' | 'pt', TableWords> = {
  zh: {
    style: '牌桌样式', view: '视角', flat: '俯视', tilt: '斜俯视', cloth: '桌布', frame: '桌框',
    cloths: { green: '墨绿', blue: '宝蓝', red: '酒红', violet: '紫色', grey: '深灰', sand: '沙色' }, woods: { maple: '枫木', oak: '橡木', cherry: '樱桃木', walnut: '胡桃木', ebony: '乌木' },
  },
  en: {
    style: 'Table style', view: 'View', flat: 'From above', tilt: 'At a slant', cloth: 'Cloth', frame: 'Frame',
    cloths: { green: 'Green', blue: 'Blue', red: 'Wine red', violet: 'Violet', grey: 'Grey', sand: 'Sand' }, woods: { maple: 'Maple', oak: 'Oak', cherry: 'Cherry', walnut: 'Walnut', ebony: 'Ebony' },
  },
  fr: {
    style: 'Style de la table', view: 'Vue', flat: 'De dessus', tilt: 'En biais', cloth: 'Tapis', frame: 'Cadre',
    cloths: { green: 'Vert', blue: 'Bleu', red: 'Bordeaux', violet: 'Violet', grey: 'Gris', sand: 'Sable' }, woods: { maple: 'Érable', oak: 'Chêne', cherry: 'Cerisier', walnut: 'Noyer', ebony: 'Ébène' },
  },
  de: {
    style: 'Tisch gestalten', view: 'Ansicht', flat: 'Von oben', tilt: 'Schräg', cloth: 'Tuch', frame: 'Rahmen',
    cloths: { green: 'Grün', blue: 'Blau', red: 'Weinrot', violet: 'Violett', grey: 'Grau', sand: 'Sand' }, woods: { maple: 'Ahorn', oak: 'Eiche', cherry: 'Kirsche', walnut: 'Nussbaum', ebony: 'Ebenholz' },
  },
  pt: {
    style: 'Estilo da mesa', view: 'Vista', flat: 'De cima', tilt: 'Inclinada', cloth: 'Pano', frame: 'Moldura',
    cloths: { green: 'Verde', blue: 'Azul', red: 'Vinho', violet: 'Violeta', grey: 'Cinza', sand: 'Areia' }, woods: { maple: 'Bordo', oak: 'Carvalho', cherry: 'Cerejeira', walnut: 'Nogueira', ebony: 'Ébano' },
  },
};
