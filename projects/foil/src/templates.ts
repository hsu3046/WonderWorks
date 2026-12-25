// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
/** Cream and blush flowers, pale enough to be mistaken for the sheet they are painted on:
 *  centre and radius as shares of the picture's width. */
const flowers: Partial<Record<string, readonly (readonly [number, number, number])[]>> = {
  'wedding-garden': [
    [.228, .221, .103], [.131, .339, .088], [.177, .448, .063], [.732, .122, .059], [.818, .284, .109], [.882, .399, .090], [.410, .187, .044],
    [.852, .158, .035], [.953, .219, .037], [.143, .990, .103], [.252, 1.110, .098], [.727, 1.158, .087], [.833, 1.032, .112], [.843, .882, .057],
    [.944, .912, .053], [.204, .803, .033], [.262, .099, .022], [.829, .497, .031], [.052, .431, .037], [.226, 1.262, .031], [.635, 1.169, .026],
  ],
};
export const flowersOf = (template: string | undefined): readonly (readonly [number, number, number])[] => flowers[template ?? ''] ?? [];
// Foil on the dark parts keeps the fine lettering crisp and leaves the printed picture showing.
export const weddingTemplates = [
  { id: 'wedding-garden', name: 'Garden vows', detail: 'Blush roses · Rose gold', file: 'wedding-garden.png', foil: 2, paper: 0, mode: 1, amount: 48 },
  { id: 'wedding-toile', name: 'Something blue', detail: 'French toile · Silver', file: 'wedding-toile.png', foil: 1, paper: 0, mode: 1, amount: 42 },
  { id: 'wedding-celestial', name: 'Written in the stars', detail: 'Celestial doves · Gold', file: 'wedding-celestial.png', foil: 0, paper: 0, mode: 1, amount: 65 },
] as const;
export type WeddingTemplateId = typeof weddingTemplates[number]['id'];
export function isWeddingTemplateId(value: unknown): value is WeddingTemplateId {
  return weddingTemplates.some(template => template.id === value);
}
