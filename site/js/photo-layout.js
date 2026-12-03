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
    {"src":"./img/photo-field/16.webp","x":418.8,"y":443.9,"w":134.9,"z":1},
    {"src":"./img/photo-field/02.webp","x":208.3,"y":1247.1,"w":134.9,"z":2},
    {"src":"./img/photo-field/05.webp","x":240.5,"y":45.5,"w":250.6,"z":3},
    {"src":"./img/photo-field/22.webp","x":63.8,"y":1247.6,"w":162.5,"z":4},
    {"src":"./img/photo-field/03.webp","x":52.2,"y":45.9,"w":134.9,"z":5},
    {"src":"./img/photo-field/09.webp","x":85.9,"y":245.1,"w":162.6,"z":6},
    {"src":"./img/photo-field/15.webp","x":109.6,"y":646.6,"w":250.6,"z":7},
    {"src":"./img/photo-field/12.webp","x":335.6,"y":1246.4,"w":135.1,"z":8},
    {"src":"./img/photo-field/17.webp","x":295.3,"y":647.9,"w":134.9,"z":9},
    {"src":"./img/photo-field/10.webp","x":421.8,"y":244,"w":250.6,"z":10},
    {"src":"./img/photo-field/23.webp","x":365.5,"y":846.4,"w":250.6,"z":11},
    {"src":"./img/photo-field/06.webp","x":421.8,"y":1044.7,"w":162.6,"z":12},
    {"src":"./img/photo-field/04.webp","x":174.5,"y":847.6,"w":134.9,"z":13},
    {"src":"./img/photo-field/11.webp","x":141.8,"y":447.3,"w":162.6,"z":14},
    {"src":"./img/photo-field/08.webp","x":480.8,"y":1247,"w":162.6,"z":15},
    {"src":"./img/photo-field/01.webp","x":120.8,"y":1447.3,"w":250.6,"z":16},
    {"src":"./img/photo-field/18.webp","x":426.8,"y":647.2,"w":134.9,"z":17},
    {"src":"./img/photo-field/13.webp","x":288.8,"y":446.8,"w":134.9,"z":18},
    {"src":"./img/photo-field/19.webp","x":486.3,"y":45.2,"w":250.6,"z":19},
    {"src":"./img/photo-field/14.webp","x":365.9,"y":1447.2,"w":250.6,"z":20},
    {"src":"./img/photo-field/21.webp","x":126.7,"y":1045.5,"w":162.6,"z":21},
    {"src":"./img/photo-field/20.webp","x":232.6,"y":245.8,"w":134.9,"z":22},
    {"src":"./img/photo-field/07.webp","x":274.4,"y":1045.5,"w":134.9,"z":23},
  ],
};
