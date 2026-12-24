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
   about   a longer description for the cat's own page
   loves   favourite things, separated by commas
   traits  personality, 1 to 5 each: { energy: 3, curiosity: 4, social: 5, affection: 4 }
   covered optional: replaces the standard checklist for this kitten only
   ------------------------------------------------------------------ */
window.CC_KITTENS = [
  { id: "koko", name: "KoKo", breed: "British Longhair", code: "blh", colour: "Blue Golden", sex: "", born: "", status: "available", quote: "", img: "assets/img/koko.jpg", photos: ["assets/img/cats/koko-2.jpg", "assets/img/cats/koko-3.jpg"] },
  { id: "ruby", name: "Ruby", breed: "British Longhair", code: "blh", colour: "Golden Bi-Colour", sex: "", born: "", status: "available", quote: "", img: "assets/img/ruby.jpg", photos: ["assets/img/cats/ruby-2.jpg", "assets/img/cats/ruby-3.jpg"] },
  { id: "jasper", name: "Jasper", breed: "British Longhair", code: "blh", colour: "Golden", sex: "", born: "", status: "available", quote: "", img: "assets/img/jasper.jpg" },
  { id: "jackson", name: "Jackson", breed: "British Shorthair", code: "bsh", colour: "", sex: "", born: "", status: "homed", quote: "", img: "assets/img/jackson.jpg" }
];

/* Shown on every card. Edit once here and every kitten updates. */
window.CC_KITTEN_PROMISE = ["Champion bloodlines", "Lifetime genetic guarantees"];
window.CC_KITTEN_COVERED = ["Health-checked", "Vaccinated", "Dewormed", "Pedigree papers"];
