/* ------------------------------------------------------------------
   KITTENS: the one place to edit when a new batch arrives.
   Every kitten card on the site (Home, Kittens page, booking, Purrfect Match)
   is drawn from this list. Copy a block, change the words, save.

   id      short name with no spaces, used in links (book.html?kitten=koko)
   name    the kitten's name
   breed   "British Shorthair", "British Longhair" or "Ragdoll"
   code    bsh, blh or rag (must match the breed; used by the filters)
   colour  e.g. "Blue Golden"
   sex     "Male" or "Female"            (leave "" to hide)
   born    e.g. "14 Aug 2026"            (leave "" to hide)
   status  "available", "reserved" or "homed"
   quote   one or two sentences about the kitten's personality (leave "" to hide)
   img     main photo
   photos  more photos for the cat's own page, e.g. ["assets/img/cats/koko-2.jpg"]
   cut     the cat on its own with no background (transparent image), for the big picture on its page
   about   a longer description for the cat's own page
   loves   favourite things, separated by commas
   traits  personality, 1 to 5 each: { energy: 3, curiosity: 4, social: 5, affection: 4 }
   covered optional: replaces the standard checklist for this kitten only
   ------------------------------------------------------------------ */
window.CC_KITTENS = [
  { id: "koko", name: "KoKo", breed: "British Longhair", code: "blh", colour: "Blue Golden", sex: "", born: "", status: "available", quote: "", img: "assets/img/koko.jpg", photos: ["assets/img/cats/koko-2.jpg", "assets/img/cats/koko-3.jpg"],
    cut: "assets/img/cats/koko-cut.webp",
    about: "KoKo is a blue golden British Longhair with a pale, cream-soft ruff, a rosy nose and very round eyes. In most of our photos KoKo is sitting in the wooden wheel, looking straight down the lens.\nUp close it is the coat you notice first: long and plush, warm gold over a lighter undercoat, with white toes to finish.\nBlue golden is one of the softer shades in the golden family." },
  { id: "ruby", name: "Ruby", breed: "British Longhair", code: "blh", colour: "Golden Bi-Colour", sex: "", born: "", status: "available", quote: "", img: "assets/img/ruby.jpg", photos: ["assets/img/cats/ruby-2.jpg", "assets/img/cats/ruby-3.jpg"],
    cut: "assets/img/cats/ruby-cut.webp",
    about: "Ruby is a golden bi-colour British Longhair: a deep golden back and a long plume of a tail, set against a bright white chest.\nThe split between the two colours is what makes Ruby easy to spot in a room full of kittens, along with a pink nose and wide, watchful eyes.\nThat tail deserves its own mention. It is nearly as long as the rest of Ruby, and just as fluffy." },
  { id: "jasper", name: "Jasper", breed: "British Longhair", code: "blh", colour: "Golden", sex: "", born: "", status: "available", quote: "", img: "assets/img/jasper.jpg",
    cut: "assets/img/cats/jasper-cut.webp",
    about: "Jasper is a golden British Longhair with a striped forehead, tufted ears and a thick white bib.\nWe photographed Jasper in the barrel of the cat tree, one paw already over the edge.\nThe gold is richest across the forehead and back, and fades to white down the chest and front." },
  { id: "jackson", name: "Jackson", breed: "British Shorthair", code: "bsh", colour: "", sex: "", born: "", status: "homed", quote: "", img: "assets/img/jackson.jpg",
    cut: "assets/img/cats/jackson-cut.webp",
    about: "Jackson is a British Shorthair with the breed\u2019s classic blue-grey coat: short, dense and plush, with copper eyes and full cheeks.\nJackson has already found a loving home." }
];

/* Shown on every card. Edit once here and every kitten updates. */
window.CC_KITTEN_PROMISE = ["Champion bloodlines", "Lifetime genetic guarantees"];
window.CC_KITTEN_COVERED = ["Health-checked", "Vaccinated", "Dewormed", "Pedigree papers"];
