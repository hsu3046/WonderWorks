"use strict";
// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
const commons = 'https://commons.wikimedia.org/wiki/File:';
const lakePage = 'https://royal.khs.go.kr/user/board/R101020000_view_storyBoard.ajax?id=20231025073255005504&siteCode=ROYAL';
const palaceChapters = [
    [0, 'The ridge', 'Below Bugaksan',
        'In 1886, Ogawa Kazumasa photographed low roofs against the hills of Hanyang (한양). Watch the tree line above Gyeongbokgung Palace (경복궁) shift against the granite ridge as the camera descends.',
        'city.png', 'Ogawa Kazumasa · Gyeongbokgung (경복궁), 1886', commons + 'Gyeongbokgung_(1886).png', '북악산'],
    [6, 'The gate', 'Geunjeongmun Gate',
        'Follow the three paths from the bottom of the plan. The raised middle lane was reserved for the king. Twelve rank stones line either side of the approach.',
        'court.jpg', 'Court plan · B004543, 1930', commons + 'B004543_경복궁근정전일곽평면도.jpg', '근정문'],
    [13, 'Officials', 'Tigers and cranes',
        'Facing the throne, military officials stand to the left and civil officials to the right. Paired tigers and cranes mark the backs of their dark robes, called danryeong (단령). The gathering and the bows are imagined.',
        'tigers.jpg', 'The Met · Rank badge, early 19th century, 51.40', 'https://www.metmuseum.org/art/collection/search/49596', '호랑이와 학'],
    [19, 'Terraces', 'Geunjeongjeon Hall',
        'The hall stands toward the rear of two terraces. The outer column axes in this plan gave the spacing of the five bays. The carvings on the stairs and railings are simplified.',
        'hall.jpg', 'Hall plan · B004580, 1930', commons + 'B004580_경복궁근정전평면도.jpg', '근정전'],
    [25, 'The throne', 'A canopy within the hall',
        'Above the Sun, Moon and Five Peaks screen (일월오봉도), two dragons curl across the canopy. Compare their long, horizontal bodies with the pair encircling the pearl in the next view.',
        'canopy.jpg', 'Throne canopy · B004613, 1930', commons + 'B004613_경복궁근정전보좌천정.jpg', '어좌 위의 닫집'],
    [32, 'Dragons', 'Seven claws on each foot',
        'Above the open hall, the dragons turn toward a single pearl. This photograph guided the curves of their spines. Smaller painted coffers surround the recess. Their colors and patterns are interpretations.',
        'ceiling.jpg', 'Central coffer · B004610, 1930', commons + 'B004610_경복궁근정전조정.jpg', '칠조룡'],
    [37, 'The bridge', 'A view from 1884',
        'Percival Lowell framed the corner of Gyeonghoeru Pavilion (경회루) beside the stone bridge and the palace wall. Watch the four officials cross toward the pavilion. Their walk is imagined.',
        'lowell.jpg', 'Percival Lowell · Gyeonghoeru (경회루), 1884', commons + 'Gyeonghoeru_1884.jpg', '경회루 돌다리'],
    [43, 'Piers', 'A change of shape',
        'The upper floor rests on 48 stone piers. Walk past the square outer row and the columns turn round. There are 24 of each shape.',
        'columns.jpg', 'Royal Palaces and Tombs Center · KOGL Type 1', lakePage, '경회루 기둥'],
    [49, 'The pond', 'Gyeonghoeru Pavilion',
        'Three stone bridges connect the main island to the eastern bank. At dusk, the light reaches the underside of the eaves and the water reflects the seven bays of the long façade.',
        'pavilion.jpg', 'Royal Palaces and Tombs Center · KOGL Type 1', lakePage, '경회루'],
    [55, 'Dusk', 'Inwangsan at dusk',
        'Look west across the two small islands. The nearest pines stand beside the water. Beyond the wall, the reconstructed village lies in the shadow of the granite slopes.',
        'overview.jpg', 'Royal Palaces and Tombs Center · KOGL Type 1', lakePage, '인왕산']
];
