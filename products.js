export const collection = [
  {
    name:'Eden', id:'eden', materials:'Rose gold & mother-of-pearl', verse:'Genesis 2:8', price:4850, floor:.813,
    specs:['38 mm rose gold','Pink mother-of-pearl','Five-link rose gold','K–01 automatic'],
    chapter:'The first light', title:'A branch in bloom',
    story:'A single cherry branch climbs the left side of Eden’s dial. As the wrist turns, the pink mother-of-pearl shifts from cream to blush beneath its rose-gold blossoms.',
    detail:'At twelve, a small cross sits just inside the minute track. The garden in Genesis inspired the flowering branch below it.',
    photos:['Eden worn with an ivory silk cuff','The fluted rose-gold bezel among lotus petals'],
    chord:[293.66,440,554.37,659.26,880]
  },
  {
    name:'Vesper',id:'vesper',materials:'Platinum & lapis lazuli',verse:'Psalm 8:3',price:6250,floor:.802,
    specs:['40 mm platinum','Lapis lazuli','Platinum & blue ceramic','K–02 automatic'],
    chapter:'Evening prayer',title:'A moon over silver',
    story:'Silver peaks trace the lower edge of a deep blue dial. Above them, a crescent catches the light beside a scattering of fine stars.',
    detail:'Vesper takes its name from evening prayer. The moon and stars recall Psalm 8, while a polished cross marks the highest point of the dial.',
    photos:['The crescent and silver peaks on Vesper’s dial','Vesper on the wrist at blue hour'],
    chord:[220,329.63,392,493.88,659.26]
  },
  {
    name:'Sanctus',id:'sanctus',materials:'Yellow gold & black onyx',verse:'John 8:12',price:5600,floor:.804,
    specs:['42 mm yellow gold','Black onyx','Black ceramic & gold','K–03 automatic'],
    chapter:'The golden hour',title:'Olive leaves in gold',
    story:'Two olive branches rise from six o’clock, their leaves picked out in yellow gold against black onyx. Twelve edges around the case reflect the last light of day.',
    detail:'A fine cross settles above the hands. The contrast of polished gold and dark stone draws on the image of light in John’s Gospel.',
    photos:['Sanctus worn with a black tailored cuff','The black ceramic bracelet on dark marble'],
    chord:[196,293.66,369.99,440,587.33]
  }
];
export const parts=[
  ['Crystal','A domed sapphire crystal protects the hands and the delicate relief beneath.'],
  ['Hands','The hour, minute and seconds hands turn on the same axis at three different speeds.'],
  ['Dial','A raised cross sits at twelve. The engraved pattern spreads out from the central pin.'],
  ['Calibre','A series of toothed wheels transfers power from the mainspring to the hands.'],
  ['Case','The winding crown sits at three. Four lugs connect the case to the bracelet.'],
  ['Caseback','The curved rotor moves with the wrist to wind the mainspring.']
];
export const euro = n => new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);
