/* Tokenization + stopwords — moved verbatim from v1 index.html. */
const STOP = {};
("a an the is are was were be been being do does did have has had what who whom whose which when where why how " +
 "tell me about of in on at for to from with and or but if then than so as by it its this that these those i you he she " +
 "his her him them they we our your my mine can could would should will shall may might please give show list any " +
 "some more most other into over under again once here there all each both few own same too very just").split(" ")
 .forEach(function(w){ STOP[w]=1; });

function tokenize(text){
  return (text.toLowerCase().replace(/-/g," ").match(/[a-z0-9][a-z0-9+]*/g) || [])
    .filter(function(t){ return t.length>1 && !STOP[t]; });
}
export { STOP, tokenize };
