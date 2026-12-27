// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// The same order drives the studio, the thumbnail strip and the offline edition.
// Each recording shares the name of its still, except the existing studio film.
export type TestSheet={
  group:'Comparisons'|'Paper'|'Colour'|'Earlier tests';
  file:string;
  title:string;
  detail:string;
  caption:string;
  seconds?:number;
};
export const testSheets:readonly TestSheet[]=[
  {group:'Comparisons',file:'Writing-on-paper.jpg',title:'Writing on paper',detail:'8 inks · 3 papers',
    caption:'Read each pair from front to back. Follow the broad downstrokes of Emerald of Chivor across all three papers.'},
  {group:'Comparisons',file:'Paper-and-ink.jpg',title:'Ink on six papers',detail:'Brush, drop and pen',
    caption:'Each row repeats the same marks on a different paper. The last column shows the back of the medium nib stroke.'},
  {group:'Comparisons',file:'Ink-expression.jpg',title:'Nib width and shimmer',detail:'EF to Flex · Kon-peki',seconds:10,
    caption:'Compare pressure on the left with speed and direction on the right. Below, silver flakes build up over one, two and four passes. Watch them catch the light as the ink dries.'},
  {group:'Comparisons',file:'Water-ratios.jpg',title:'Water ratios',detail:'0%, 35%, 70% and 90%',seconds:10,
    caption:'The brush and dropper travel down the page from pure ink to a very dilute wash. Look just beyond each coloured edge for damp paper.'},
  {group:'Comparisons',file:'Ink-pooling.jpg',title:'A pause in the stroke',detail:'Brush contact · Kon-peki',seconds:10,
    caption:'The second stroke pauses for two seconds. Follow the darker pool as the brush picks it up and moves on.'},
  {group:'Comparisons',file:'Ink-motion.jpg',title:'Drying and falling drops',detail:'3 drying speeds',seconds:10,
    caption:'Watch the darker rim form at each speed. The dropper keeps the same pace as the ink beneath it dries.'},
  {group:'Comparisons',file:'Ink-timing.jpg',title:'How far the edge moves',detail:'0.25 to 8 seconds',
    caption:'Each crop follows the same fibres. The numbers below the images give the total width of the stroke in paper pixels.'},
  {group:'Comparisons',file:'Ink-drops.jpg',title:'Five drops as they dry',detail:'5 inks · 3 moments',
    caption:'Compare the centre and the rim at 0.16, 2 and 10 seconds. Notice the green emerging around the pale blue of Manyo Haha.'},
  {group:'Paper',file:'Tomoe.jpg',title:'Tomoe River',detail:'52 g/m² · Front',
    caption:'The smooth surface retains liquid. A red sheen gathers around the teal wash while gold flakes catch the light.'},
  {group:'Paper',file:'TomoeBack.jpg',title:'Tomoe River',detail:'52 g/m² · Back',
    caption:'This thin paper shows a diffuse shadow of the writing. Very little colour reaches the reverse.'},
  {group:'Paper',file:'Midori.jpg',title:'Midori MD',detail:'Cream',
    caption:'Compare the cream ground under the fine strokes with the more saturated colour in the overlapping brush marks.'},
  {group:'Paper',file:'Leuchtturm.jpg',title:'Leuchtturm1917',detail:'A5 notebook',
    caption:'Follow the texture along the brush edge and the small pools where the pen slows down.'},
  {group:'Paper',file:'Rhodia.jpg',title:'Rhodia Nº 18',detail:'80 g/m²',
    caption:'The thin lines stay crisp. Compare the small amount of sheen along the brush edge with Tomoe River.'},
  {group:'Paper',file:'Step.jpg',title:'Step Forward',detail:'21 lb copy paper',
    caption:'This wheat straw paper holds a clean line and some sheen, even in the broadest downstrokes.'},
  {group:'Paper',file:'Office.jpg',title:'Wow Office Works',detail:'20 lb · Front',
    caption:'Ink spreads along the fibres and sinks into the sheet. Compare its broken edges with the lines on Step Forward.'},
  {group:'Paper',file:'OfficeBack.jpg',title:'Wow Office Works',detail:'20 lb · Back',
    caption:'Look for teal spots under the broad downstrokes. The finer lines leave much less colour on the back.'},
  {group:'Colour',file:'Ink-chart.webp',title:'Ink chart',detail:'42 bottled inks',
    caption:'The swatches follow the order of the ink library. They show each ink with its original shimmer on Tomoe River.'},
  {group:'Colour',file:'Separation.webp',title:'Colour separation',detail:'Sailor Manyo Haha',
    caption:'Look for pale violet and green in the same blue wash. Zoom in to compare the edge of a drop with a fine pen stroke.'},
  {group:'Colour',file:'Dyes.jpg',title:'Wet on wet',detail:'Emerald of Chivor × Yama-budo',
    caption:'Two colours meet on damp paper. Follow the irregular boundary where the dyes begin to travel together.'},
  {group:'Colour',file:'Lilacs.jpg',title:'Three lilacs',detail:'1 reference · 3 mixes',
    caption:'From left to right, compare LAMY Dark Lilac 2016 with mixtures in ratios of 3 ∶ 1, 2 ∶ 1 and 6 ∶ 2 ∶ 1.'},
  {group:'Colour',file:'Kiwa-guro.jpg',title:'Stops and starts',detail:'Sailor Kiwa-guro',
    caption:'A single brush stroke pauses at 22 points. The pigment darkens where the brush rests and follows it into the next curve.'},
  {group:'Colour',file:'Tide.webp',title:'Tide',detail:'Studio recording',seconds:30,
    caption:'Teal, violet and copper meet in a broad wash. The film also shows handwriting, falling drops and dye mixing.'},
  {group:'Earlier tests',file:'Fountain-pen.webp',title:'Fountain pen response',detail:'M and B nibs',
    caption:'Compare the original lines on the left with the revised nibs on the right. The same gesture varies in width as the pen changes direction.'},
  {group:'Earlier tests',file:'Ink-details.webp',title:'Layers and flakes',detail:'Overlapping strokes · Flex',
    caption:'Before on the left, after on the right. Look at the overlapping blue wash, the different sizes of silver flakes and the flex nib loops.'},
  {group:'Earlier tests',file:'Ink-spread.webp',title:'Limiting the spread',detail:'4 passes · Fast dry',
    caption:'The earlier wash on the left kept expanding. On the right, the revised edge stays near the original stroke. The four drops show automatic shimmer.'},
  {group:'Earlier tests',file:'Wet-paper.webp',title:'Reflections on wet paper',detail:'Water and Manyo Haha',seconds:8,
    caption:'The raised highlight on the left becomes a softer reflection among wet fibres on the right. The lower strip shows clear water.'},
  {group:'Earlier tests',file:'Kon-peki.webp',title:'Colour at the rim',detail:'Kon-peki · 21% water',
    caption:'The original stroke is above the revised one. Below, compare the margins of Manyo Haha, Apache Sunset and Yama-budo.'},
];
export const clipFile=(sheet:TestSheet)=>sheet.file==='Tide.webp'?'preview.mp4':sheet.seconds?sheet.file.replace(/\.[^.]+$/,'.mp4'):'';
