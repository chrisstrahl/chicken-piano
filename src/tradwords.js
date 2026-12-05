// Traditional words for the tunes the chicken songs come from, shown under the notes when a grown-up picks
// "traditional names and words" on the grown-ups' page. Same format as lyrics in songs.js: one word per
// sounding note (ties count), "_" = no word on that note. test/songlib.mjs checks every count.
//
// PUBLIC DOMAIN ONLY: folk songs, nursery rhymes and carols, and songs published before 1929. Pieces with no
// traditional words (Canon, Für Elise, the Mountain King, Westminster Chimes...) are left out on purpose: in
// traditional mode they show no words. Where the chicken arrangement is shorter than the real song, the words
// follow the arrangement (Three Blind Mice, Joy to the World, La Cucaracha, Daisy Bell).
export const TRAD_WORDS = {
  eggs: "Hot cross buns! Hot cross buns! One a pen- ny, two a pen- ny, Hot cross buns!",
  moon: "Au clair de la lu- ne, mon a- mi Pier- rot, Prê- te- moi ta plu- me pour é- crire un mot.",
  clucky: "Ma- ry had a lit- tle lamb, lit- tle lamb, lit- tle lamb, Ma- ry had a lit- tle lamb, its fleece was white as snow.",
  hens: "Joy- ful, joy- ful, we a- dore thee, God of glo- ry, Lord of love; Hearts un- fold like flow'rs be- fore thee, op'n- ing to the sun a- bove.",
  jingle: "Jin- gle bells, jin- gle bells, jin- gle all the way! Oh what fun it is to ride in a one- horse o- pen sleigh!",
  lightly: "Light- ly row, light- ly row, o'er the glas- sy waves we go; Smooth- ly glide, smooth- ly glide, on the si- lent tide. Let the winds and wa- ters be min- gled with our mel- o- dy; Sing and float, sing and float, in our lit- tle boat.",
  brownhens: "Three blind mice, three blind mice, see them run, see them run, such a sight as three blind mice!",
  aunthenny: "Go tell Aunt Rho- dy, go tell Aunt Rho- dy, go tell Aunt Rho- dy the old gray goose is dead.",
  march: "Oh when the saints go march- ing in, oh when the saints go march- ing in, Oh I want to be in that num- ber, when the saints go march- ing in!",
  michael: "Mi- chael, row the boat a- shore, Hal- le- lu- jah! Mi- chael, row the boat a- shore, Hal- le- lu- _ jah!",
  twinkle: "Twin- kle, twin- kle, lit- tle star, how I won- der what you are. Up a- bove the world so high, like a dia- mond in the sky. Twin- kle, twin- kle, lit- tle star, how I won- der what you are!",
  races: "Camp- town la- dies sing this song, doo- dah! doo- dah! Camp- town race- track's five miles long, oh de doo- dah day!",
  coop: "Lon- don Bridge is fall- ing down, fall- ing down, fall- ing down. Lon- don Bridge is fall- ing down, my fair la- dy!",
  roll: "Row, row, row your boat, gent- ly down the stream. Mer- ri- ly, mer- ri- ly, mer- ri- ly, mer- ri- ly, life is but a dream.",
  farm: "Old Mac- Don- ald had a farm, E- I- E- I- O! On his farm he had some chicks, E- I- E- I- O! Chick chick here, chick chick there, Old Mac- Don- ald had a farm, E- I- E- I- O!",
  wenceslas: "Good King Wen- ces- las looked out on the feast of Ste- phen, When the snow lay round a- bout, deep and crisp and e- ven.",
  skiplou: "Lost my part- ner, what'll I do? Lost my part- ner, what'll I do? Lost my part- ner, what'll I do? Skip to my Lou, dar- ling.",
  deck: "Deck the halls with boughs of hol- ly, fa la la la la, la la la la! 'Tis the sea- son to be jol- ly, fa la la la la, la la la la!",
  yankee: "Yan- kee Doo- dle went to town a- rid- ing on a po- ny, stuck a feath- er in his cap and called it mac- a- ro- ni!",
  henny: "Dai- sy, Dai- sy, give me your an- swer, do! I'm half cra- zy, all for the love of you! Give me your an- swer, do!",
  grace: "A- maz- ing grace, how sweet the sound, that saved a wretch like me. I once was lost, but now am found, was blind, but now I see.",
  bday: "Hap- py birth- day to you, hap- py birth- day to you, hap- py birth- day dear bud- dy, hap- py birth- day to you!",
  merry: "We wish you a mer- ry Christ- mas, we wish you a mer- ry Christ- mas, we wish you a mer- ry Christ- mas and a hap- py new year!",
  cluckaracha: "La cu- ca- ra- cha, la cu- ca- ra- cha, ya no pue- de ca- mi- nar! La cu- ca- ra- cha, la cu- ca- ra- cha, ya no pue- de ca- mi- nar, Olé!",
  silent: "Si- lent _ night, ho- ly _ night, all is calm, all is bright. 'Round yon vir- gin, moth- er and child _ ho- ly in- fant so ten- der and mild, sleep in heav- en- ly peace _ sleep in heav- en- ly peace _",
  goinghome: "Go- in' home, go- in' home, I'm a- go- in' home. Qui- et- like, some still day, I'm jes' go- in' home.",
  oldhen: "This old man, he played one, he played knick- knack on my thumb, with a knick- knack pad- dy- whack, give a dog a bone, this old man came roll- ing home.",
  frere: "Are you sleep- ing, are you sleep- ing, Broth- er John? Broth- er John? Morn- ing bells are ring- ing, morn- ing bells are ring- ing, ding, dang, dong! ding, dang, dong!",
  mycoop: "My coun- try, 'tis of thee, sweet land of lib- er- ty, of thee I sing. Land where my fa- thers died, land of the pil- grims' pride, from ev- _ 'ry _ moun- tain- side, let _ free- dom ring!",
  auldlang: "Should auld ac- quaint- ance be for- got, and nev- er brought to mind? Should auld ac- quaint- ance be for- got, and days of auld lang syne?",
  susanna: "I come from Al- a- ba- ma _ with my ban- jo on my knee, I'm go- ing to Lou- i- si- an- a, my true love for to see. Oh! Su- san- na, _ oh don't you cry for me, for I come from Al- a- ba- ma with my ban- jo on my knee.",
  clementine: "Oh my dar- ling, oh my dar- ling, oh my dar- ling Clem- en- tine, you are lost and gone for- ev- er, dread- ful sor- ry, Clem- en- tine.",
  greensleeves: "A- las, my love, you do me wrong to cast me off dis- cour- teous- ly, _ _ _ for I have loved you well and long, de- light- ing in your com- pa- ny. _ _",
  joy: "Joy to the world, the Lord is come! Let earth re- ceive her King; let ev- ery heart pre- pare Him room, and heav'n, and heav'n and na- ture sing!",
  itsybitsy: "The it- sy bit- sy spi- der went up the wa- ter spout, down came the rain and washed the spi- der _ out, out came the sun and dried up all the rain, and the it- sy bit- sy spi- der went up the spout a- gain.",
  popegg: "All a- round the mul- ber- ry bush, mon- key chased the wea- sel; the mon- key thought 'twas all in fun, pop! goes the wea- sel!",
};
