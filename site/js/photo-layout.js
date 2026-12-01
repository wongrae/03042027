// Hand-made layout for the photo field, written by the layout editor
// (npm run serve, then open http://localhost:8080/__layout-editor/).
// null = use the automatic arrangement (afterduskmedia.com's block).
// Sizes are px of a 500px-wide frame (about a phone screen); x, y are each
// photo's centre and w its width (its height follows its own shape). Higher z = on top.
export const photoLayout = {
  width: 500,
  height: 1600,
  shift: 800, // how far down each sideways repeat of the frame is moved
  photos: [
    {"src":"./img/photo-field/16.webp","x":420,"y":435,"w":134.9,"z":1},
    {"src":"./img/photo-field/02.webp","x":205,"y":1250,"w":134.9,"z":2},
    {"src":"./img/photo-field/05.webp","x":240,"y":45,"w":250.6,"z":3},
    {"src":"./img/photo-field/22.webp","x":65,"y":1250,"w":162.5,"z":4},
    {"src":"./img/photo-field/03.webp","x":50,"y":40,"w":134.9,"z":5},
    {"src":"./img/photo-field/09.webp","x":85,"y":245,"w":162.6,"z":6},
    {"src":"./img/photo-field/15.webp","x":105,"y":655,"w":250.6,"z":7},
    {"src":"./img/photo-field/12.webp","x":335,"y":1255,"w":135.1,"z":8},
    {"src":"./img/photo-field/17.webp","x":290,"y":645,"w":134.9,"z":9},
    {"src":"./img/photo-field/10.webp","x":425,"y":245,"w":250.6,"z":10},
    {"src":"./img/photo-field/23.webp","x":365,"y":845,"w":250.6,"z":11},
    {"src":"./img/photo-field/06.webp","x":425,"y":1035,"w":162.6,"z":12},
    {"src":"./img/photo-field/04.webp","x":170,"y":850,"w":134.9,"z":13},
    {"src":"./img/photo-field/11.webp","x":140,"y":450,"w":162.6,"z":14},
    {"src":"./img/photo-field/08.webp","x":480,"y":1240,"w":162.6,"z":15},
    {"src":"./img/photo-field/01.webp","x":110,"y":1450,"w":250.6,"z":16},
    {"src":"./img/photo-field/18.webp","x":420,"y":640,"w":134.9,"z":17},
    {"src":"./img/photo-field/13.webp","x":285,"y":450,"w":134.9,"z":18},
    {"src":"./img/photo-field/19.webp","x":485,"y":50,"w":250.6,"z":19},
    {"src":"./img/photo-field/14.webp","x":355,"y":1455,"w":250.6,"z":20},
    {"src":"./img/photo-field/21.webp","x":135,"y":1060,"w":162.6,"z":21},
    {"src":"./img/photo-field/20.webp","x":230,"y":240,"w":134.9,"z":22},
    {"src":"./img/photo-field/07.webp","x":280,"y":1055,"w":134.9,"z":23},
  ],
};
