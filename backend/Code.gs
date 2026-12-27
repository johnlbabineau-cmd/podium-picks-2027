/**
 * Podium Picks 2027: saves everyone's picks in this Google Sheet and sends the emails.
 * Nothing in here needs editing. Set-up steps: https://github.com/johnlbabineau-cmd/podium-picks-2027#switch-on-sign-ups-and-emails
 *
 * @OnlyCurrentDoc
 */

var SITE = 'https://johnlbabineau-cmd.github.io/podium-picks-2027/';
var HOUR = 3600 * 1000;
var KEEP_FOR_SIGN_IN = 15; // Emails held back each day so friends can always get a sign-in code.
var MAX_PLAYERS = 200;
var BUNDLED_SEASON = {"year":2027,"name":"Podium Picks 2027","points":{"winner":25,"exact":5,"one":3,"two":1,"inTop16":2,"perChance":10,"min":10,"max":200},"categories":[{"id":"wrc","group":"title","title":"Which brand wins the World Rally Championship?","short":"WRC title","board":"WRC TITLE","type":"one","kind":"brand","lockAt":"2027-01-21T12:00:00Z","opens":"the Monte Carlo Rally starts","last":"Toyota","options":["toyota","ford","lancia","skoda","pro","rmc"],"endAt":"2027-11-28T15:00:00Z","season":true,"counts":"the manufacturers' (constructors') title"},{"id":"daytona24","group":"race","title":"Which brand wins the Daytona 24 outright?","short":"Daytona 24","board":"DAYTONA 24","type":"one","kind":"brand","lockAt":"2027-01-30T18:40:00Z","opens":"the green flag drops","last":"Porsche","options":["porsche","cadillac","bmw","aston-martin"],"endAt":"2027-01-31T18:45:00Z","counts":"the overall winner"},{"id":"imsa","group":"title","title":"Which brand wins the IMSA championship?","short":"IMSA title","board":"IMSA TITLE","type":"one","kind":"brand","lockAt":"2027-01-30T18:40:00Z","opens":"the Daytona 24 starts","last":"Cadillac","options":["cadillac","porsche","bmw","aston-martin"],"endAt":"2027-10-10T03:00:00Z","season":true,"counts":"the GTP manufacturers' title"},{"id":"nascar","group":"table","title":"Who finishes in the NASCAR Cup top 16, and in what order?","short":"NASCAR top 16","board":"NASCAR","type":"top16","kind":"driver","lockAt":"2027-02-19T00:00:00Z","opens":"the Daytona Duels start","last":"Kyle Larson","options":["kyle-larson","christopher-bell","denny-hamlin","ryan-blaney","tyler-reddick","chase-briscoe","joey-logano","william-byron","ty-gibbs","austin-cindric","bubba-wallace","chase-elliott","daniel-suarez","carson-hocevar","ryan-preece","chris-buescher","shane-van-gisbergen","ross-chastain","michael-mcdowell","todd-gilliland","josh-berry","erik-jones","austin-dillon","aj-allmendinger","alex-bowman","zane-smith","ricky-stenhouse-jr","riley-herbst","noah-gragson","cole-custer","connor-zilisch","ty-dillon","cody-ware","austin-hill","corey-heim","jesse-love"],"size":16,"endAt":"2027-11-15T00:00:00Z","season":true,"counts":"the final drivers' standings"},{"id":"daytona500","group":"race","title":"Which brand wins the Daytona 500?","short":"Daytona 500","board":"DAYTONA500","type":"one","kind":"brand","lockAt":"2027-02-21T19:30:00Z","opens":"the green flag drops","last":"Toyota","options":["chevrolet","toyota","ford","dodge"],"endAt":"2027-02-22T00:00:00Z","counts":"the winning car's brand"},{"id":"supercars","group":"title","title":"Which brand wins the Supercars Championship?","short":"Supercars title","board":"SUPERCARS","type":"one","kind":"brand","lockAt":"2027-02-26T00:00:00Z","opens":"the opening weekend in Sydney starts","last":"Ford","options":["ford","toyota","chevrolet"],"endAt":"2027-11-28T09:00:00Z","season":true,"counts":"the constructors' standings"},{"id":"f1-drivers","group":"table","title":"What order do the F1 drivers finish the season in?","short":"F1 drivers","board":"F1 DRIVERS","type":"order","kind":"driver","lockAt":"2027-03-12T09:00:00Z","opens":"the opening race weekend starts","last":"Kimi Antonelli","options":["kimi-antonelli","max-verstappen","george-russell","lando-norris","lewis-hamilton","charles-leclerc","oscar-piastri","isack-hadjar","liam-lawson","pierre-gasly","arvid-lindblad","franco-colapinto","oliver-bearman","gabriel-bortoleto","nico-hulkenberg","carlos-sainz","fernando-alonso","alexander-albon","lance-stroll","valtteri-bottas","sergio-perez","rafael-camara"],"endAt":"2027-12-12T16:00:00Z","season":true,"counts":"the final drivers' standings"},{"id":"f1-teams","group":"table","title":"What order do the F1 teams finish the season in?","short":"F1 constructors","board":"F1 TEAMS","type":"order","kind":"team","lockAt":"2027-03-12T09:00:00Z","opens":"the opening race weekend starts","last":"Mercedes","options":["mercedes","ferrari","red-bull","mclaren","racing-bulls","alpine","haas","audi","williams","aston-martin","cadillac"],"double":true,"endAt":"2027-12-12T16:00:00Z","season":true,"counts":"the final constructors' standings"},{"id":"wec","group":"title","title":"Which brand wins the World Endurance Championship?","short":"WEC title","board":"WEC TITLE","type":"one","kind":"brand","lockAt":"2027-03-27T08:00:00Z","opens":"race day begins in Qatar","last":"Toyota","options":["toyota","ferrari","bmw","cadillac","mclaren","ford","aston-martin","genesis"],"endAt":"2027-11-06T20:00:00Z","season":true,"counts":"the Hypercar manufacturers' title"},{"id":"nurburgring24","group":"race","title":"Which brand wins the Nürburgring 24?","short":"Nürburgring 24","board":"NURB 24","type":"one","kind":"brand","lockAt":"2027-05-29T13:00:00Z","opens":"the race starts","last":"Mercedes-AMG","options":["mercedes","porsche","bmw","audi","ferrari","aston-martin","lamborghini","mclaren","ford","toyota","other"],"endAt":"2027-05-30T13:15:00Z","counts":"the overall winner"},{"id":"indy500","group":"race","title":"Which driver wins the Indy 500?","short":"Indy 500","board":"INDY 500","type":"one","kind":"driver","lockAt":"2027-05-30T16:30:00Z","opens":"the green flag drops","last":"Felix Rosenqvist","options":["felix-rosenqvist","alex-palou","david-malukas","pato-oward","kyle-kirkwood","josef-newgarden","scott-mclaughlin","scott-dixon","christian-lundgaard","will-power","marcus-ericsson","alexander-rossi","christian-rasmussen","marcus-armstrong","mick-schumacher","colton-herta","takuma-sato","conor-daly","ryan-hunter-reay","graham-rahal","louis-foster","kyffin-simpson","rinus-veekay","nolan-siegel","dennis-hauger","josh-pierson","alex-dunne","nikita-johnson","other-driver"],"endAt":"2027-05-30T20:30:00Z","counts":"the race winner"},{"id":"monaco","group":"race","title":"Which driver wins the Monaco Grand Prix?","short":"Monaco GP","board":"MONACO","type":"one","kind":"driver","lockAt":"2027-06-04T09:00:00Z","opens":"the Monaco race weekend starts","last":"Kimi Antonelli","options":["kimi-antonelli","max-verstappen","george-russell","lando-norris","lewis-hamilton","charles-leclerc","oscar-piastri","isack-hadjar","liam-lawson","pierre-gasly","arvid-lindblad","franco-colapinto","oliver-bearman","gabriel-bortoleto","nico-hulkenberg","carlos-sainz","fernando-alonso","alexander-albon","lance-stroll","valtteri-bottas","sergio-perez","rafael-camara","other-driver"],"endAt":"2027-06-06T15:30:00Z","counts":"the winner of Sunday’s Grand Prix, not the sprint"},{"id":"lemans24","group":"race","title":"Which brand wins the Le Mans 24?","short":"Le Mans 24","board":"LE MANS 24","type":"one","kind":"brand","lockAt":"2027-06-12T14:00:00Z","opens":"the race starts","last":"Toyota","options":["toyota","ferrari","bmw","cadillac","mclaren","ford","aston-martin","genesis"],"endAt":"2027-06-13T14:10:00Z","counts":"the overall winner"},{"id":"spa24","group":"race","title":"Which brand wins the Spa 24?","short":"Spa 24","board":"SPA 24","type":"one","kind":"brand","lockAt":"2027-06-26T14:00:00Z","opens":"the race starts","last":"Porsche","options":["porsche","mercedes","bmw","ferrari","aston-martin","mclaren","audi","lamborghini","ford","chevrolet","toyota","other"],"endAt":"2027-06-27T14:45:00Z","counts":"the overall winner"},{"id":"bathurst","group":"race","title":"Which brand wins the Bathurst 1000?","short":"Bathurst 1000","board":"BATHURST","type":"one","kind":"brand","lockAt":"2027-10-10T00:00:00Z","opens":"the race starts","last":"Ford","options":["ford","toyota","chevrolet"],"endAt":"2027-10-10T07:30:00Z","counts":"the winning car's brand"}],"drivers":{"felix-rosenqvist":{"name":"Felix Rosenqvist","team":"Arrow McLaren","num":"7","c1":"#FF7A00","c2":"#FFFFFF"},"alex-palou":{"name":"Álex Palou","team":"Chip Ganassi Racing","num":"10","c1":"#E8B400","c2":"#D22630"},"david-malukas":{"name":"David Malukas","team":"Team Penske","num":"12","c1":"#C8102E","c2":"#FFFFFF"},"pato-oward":{"name":"Pato O'Ward","team":"Arrow McLaren","num":"5","c1":"#FF7A00","c2":"#14161A"},"kyle-kirkwood":{"name":"Kyle Kirkwood","team":"Andretti Global","num":"27","c1":"#D9001F","c2":"#FFFFFF"},"josef-newgarden":{"name":"Josef Newgarden","team":"Team Penske","num":"2","c1":"#0033A0","c2":"#FFFFFF"},"scott-mclaughlin":{"name":"Scott McLaughlin","team":"Team Penske","num":"3","c1":"#E3B900","c2":"#E4002B"},"scott-dixon":{"name":"Scott Dixon","team":"Arrow McLaren","num":"6","c1":"#FF7A00","c2":"#1E90D6"},"christian-lundgaard":{"name":"Christian Lundgaard","team":"Chip Ganassi Racing","num":"9","c1":"#EE7600","c2":"#FFFFFF"},"will-power":{"name":"Will Power","team":"Andretti Global","num":"26","c1":"#D99A00","c2":"#1D1D1D"},"marcus-ericsson":{"name":"Marcus Ericsson","team":"Andretti Global","num":"28","c1":"#008FC7","c2":"#FFFFFF"},"alexander-rossi":{"name":"Alexander Rossi","team":"Ed Carpenter Racing","num":"20","c1":"#25282D","c2":"#E4002B"},"christian-rasmussen":{"name":"Christian Rasmussen","team":"Ed Carpenter Racing","num":"21","c1":"#00743A","c2":"#1D1D1D"},"marcus-armstrong":{"name":"Marcus Armstrong","team":"Meyer Shank Racing","num":"60","c1":"#D11B70","c2":"#1D1D1D"},"mick-schumacher":{"name":"Mick Schumacher","team":"Meyer Shank Racing","num":"66","c1":"#1B3D6D","c2":"#E31C79"},"colton-herta":{"name":"Colton Herta","team":"Team Penske","num":"22","c1":"#E3B900","c2":"#1D1D1D"},"takuma-sato":{"name":"Takuma Sato","team":"Dreyer & Reinbold Racing","num":"23","c1":"#C8102E","c2":"#FFFFFF"},"conor-daly":{"name":"Conor Daly","team":"Dreyer & Reinbold Racing","num":"24","c1":"#25282D","c2":"#F5B335"},"ryan-hunter-reay":{"name":"Ryan Hunter-Reay","team":"Arrow McLaren","num":"31","c1":"#FF7A00","c2":"#D22630"},"graham-rahal":{"name":"Graham Rahal","team":"Rahal Letterman Lanigan","num":"15","c1":"#0033A0","c2":"#FFFFFF"},"louis-foster":{"name":"Louis Foster","team":"Rahal Letterman Lanigan","num":"45","c1":"#7A0019","c2":"#FFFFFF"},"kyffin-simpson":{"name":"Kyffin Simpson","team":"Chip Ganassi Racing","num":"8","c1":"#0057B8","c2":"#FFFFFF"},"rinus-veekay":{"name":"Rinus VeeKay","team":"Hollinger Motorsport","num":"76","c1":"#3F9C35","c2":"#1D1D1D"},"nolan-siegel":{"name":"Nolan Siegel","team":"Hollinger Motorsport","num":"77","c1":"#3F9C35","c2":"#FFFFFF"},"dennis-hauger":{"name":"Dennis Hauger","team":"A. J. Foyt Enterprises","num":"14","c1":"#A6192E","c2":"#1D1D1D"},"josh-pierson":{"name":"Josh Pierson","team":"A. J. Foyt Enterprises","num":"4","c1":"#A6192E","c2":"#FFFFFF"},"alex-dunne":{"name":"Alex Dunne","team":"Dale Coyne Racing","num":"18","c1":"#00743A","c2":"#FFFFFF"},"nikita-johnson":{"name":"Nikita Johnson","team":"Dale Coyne Racing","num":"19","c1":"#D22630","c2":"#FFFFFF"},"kyle-larson":{"name":"Kyle Larson","team":"Hendrick Motorsports","num":"5","c1":"#0B3E91","c2":"#E31B23","brand":"chevrolet"},"christopher-bell":{"name":"Christopher Bell","team":"Joe Gibbs Racing","num":"20","c1":"#E8B400","c2":"#1D1D1D","brand":"toyota"},"denny-hamlin":{"name":"Denny Hamlin","team":"Joe Gibbs Racing","num":"11","c1":"#4D148C","c2":"#FF6600","brand":"toyota"},"ryan-blaney":{"name":"Ryan Blaney","team":"Team Penske","num":"12","c1":"#E3B900","c2":"#1D1D1D","brand":"ford"},"tyler-reddick":{"name":"Tyler Reddick","team":"23XI Racing","num":"45","c1":"#25282D","c2":"#E4002B","brand":"toyota"},"chase-briscoe":{"name":"Chase Briscoe","team":"Joe Gibbs Racing","num":"19","c1":"#EE7600","c2":"#1D1D1D","brand":"toyota"},"joey-logano":{"name":"Joey Logano","team":"Team Penske","num":"22","c1":"#E3B900","c2":"#D22630","brand":"ford"},"william-byron":{"name":"William Byron","team":"Hendrick Motorsports","num":"24","c1":"#C8102E","c2":"#FFD100","brand":"chevrolet"},"ty-gibbs":{"name":"Ty Gibbs","team":"Joe Gibbs Racing","num":"54","c1":"#2F3237","c2":"#41B6E6","brand":"toyota"},"austin-cindric":{"name":"Austin Cindric","team":"Team Penske","num":"2","c1":"#D22630","c2":"#F5F5F5","brand":"ford"},"bubba-wallace":{"name":"Bubba Wallace","team":"23XI Racing","num":"23","c1":"#D50032","c2":"#1D1D1D","brand":"toyota"},"chase-elliott":{"name":"Chase Elliott","team":"Hendrick Motorsports","num":"9","c1":"#0B5FB0","c2":"#F5F5F5","brand":"chevrolet"},"daniel-suarez":{"name":"Daniel Suárez","team":"Spire Motorsports","num":"7","c1":"#00843D","c2":"#FFFFFF","brand":"chevrolet"},"carson-hocevar":{"name":"Carson Hocevar","team":"Spire Motorsports","num":"77","c1":"#EFB000","c2":"#1D1D1D","brand":"chevrolet"},"ryan-preece":{"name":"Ryan Preece","team":"RFK Racing","num":"6","c1":"#C8102E","c2":"#0C2340","brand":"ford"},"chris-buescher":{"name":"Chris Buescher","team":"RFK Racing","num":"17","c1":"#0C2340","c2":"#C8102E","brand":"ford"},"shane-van-gisbergen":{"name":"Shane van Gisbergen","team":"Trackhouse Racing","num":"97","c1":"#0033A0","c2":"#E4002B","brand":"chevrolet"},"ross-chastain":{"name":"Ross Chastain","team":"Trackhouse Racing","num":"1","c1":"#D22630","c2":"#FFFFFF","brand":"chevrolet"},"michael-mcdowell":{"name":"Michael McDowell","team":"Spire Motorsports","num":"71","c1":"#0057B8","c2":"#FF6A13","brand":"chevrolet"},"todd-gilliland":{"name":"Todd Gilliland","team":"Front Row Motorsports","num":"34","c1":"#E0A800","c2":"#D22630","brand":"ford"},"josh-berry":{"name":"Josh Berry","team":"Legacy Motor Club","num":"42","c1":"#008C95","c2":"#1D1D1D","brand":"toyota"},"erik-jones":{"name":"Erik Jones","team":"Legacy Motor Club","num":"43","c1":"#2A9FD0","c2":"#D22630","brand":"toyota"},"austin-dillon":{"name":"Austin Dillon","team":"Richard Childress Racing","num":"3","c1":"#24262A","c2":"#F2F2F2","brand":"chevrolet"},"aj-allmendinger":{"name":"AJ Allmendinger","team":"Kaulig Racing","num":"16","c1":"#8A1538","c2":"#F4B223","brand":"dodge"},"alex-bowman":{"name":"Alex Bowman","team":"Hendrick Motorsports","num":"48","c1":"#5B2D90","c2":"#FFFFFF","brand":"chevrolet"},"zane-smith":{"name":"Zane Smith","team":"Front Row Motorsports","num":"38","c1":"#003A70","c2":"#B9C0C7","brand":"ford"},"ricky-stenhouse-jr":{"name":"Ricky Stenhouse Jr.","team":"Hyak Motorsports","num":"47","c1":"#D71920","c2":"#FFC72C","brand":"chevrolet"},"riley-herbst":{"name":"Riley Herbst","team":"Legacy Motor Club","num":"84","c1":"#1E3A5F","c2":"#41B6E6","brand":"toyota"},"noah-gragson":{"name":"Noah Gragson","team":"Front Row Motorsports","num":"4","c1":"#00558C","c2":"#F5B335","brand":"ford"},"cole-custer":{"name":"Cole Custer","team":"Haas Factory Team","num":"41","c1":"#B3122A","c2":"#1D1D1D","brand":"chevrolet"},"connor-zilisch":{"name":"Connor Zilisch","team":"Trackhouse Racing","num":"88","c1":"#D9001F","c2":"#0C2340","brand":"chevrolet"},"ty-dillon":{"name":"Ty Dillon","team":"Kaulig Racing","num":"10","c1":"#8A1538","c2":"#FFFFFF","brand":"dodge"},"cody-ware":{"name":"Cody Ware","team":"Rick Ware Racing","num":"51","c1":"#003DA5","c2":"#E4002B","brand":"chevrolet"},"austin-hill":{"name":"Austin Hill","team":"Richard Childress Racing","num":"33","c1":"#0A7A3B","c2":"#FFFFFF","brand":"chevrolet"},"corey-heim":{"name":"Corey Heim","team":"23XI Racing","num":"67","c1":"#005EB8","c2":"#FFFFFF","brand":"toyota"},"jesse-love":{"name":"Jesse Love","team":"Wood Brothers Racing","num":"21","c1":"#B31B1B","c2":"#FFFFFF","brand":"ford"},"kimi-antonelli":{"name":"Kimi Antonelli","team":"Mercedes","num":"12","c1":"#00A79B","c2":"#101820"},"max-verstappen":{"name":"Max Verstappen","team":"Red Bull Racing","num":"3","c1":"#16264F","c2":"#FFC906"},"george-russell":{"name":"George Russell","team":"Mercedes","num":"63","c1":"#00A79B","c2":"#D9E2E4"},"lando-norris":{"name":"Lando Norris","team":"McLaren","num":"4","c1":"#FF8000","c2":"#14161A"},"lewis-hamilton":{"name":"Lewis Hamilton","team":"Ferrari","num":"44","c1":"#D40019","c2":"#FFD400"},"charles-leclerc":{"name":"Charles Leclerc","team":"Ferrari","num":"16","c1":"#D40019","c2":"#FFFFFF"},"oscar-piastri":{"name":"Oscar Piastri","team":"McLaren","num":"81","c1":"#FF8000","c2":"#2C6BFF"},"isack-hadjar":{"name":"Isack Hadjar","team":"Red Bull Racing","num":"6","c1":"#16264F","c2":"#E4002B"},"liam-lawson":{"name":"Liam Lawson","team":"Racing Bulls","num":"30","c1":"#2348D8","c2":"#FFFFFF"},"pierre-gasly":{"name":"Pierre Gasly","team":"Alpine","num":"10","c1":"#1673D9","c2":"#FF87BC"},"arvid-lindblad":{"name":"Arvid Lindblad","team":"Racing Bulls","num":"41","c1":"#2348D8","c2":"#E8303F"},"franco-colapinto":{"name":"Franco Colapinto","team":"Alpine","num":"43","c1":"#1673D9","c2":"#A8DDF5"},"oliver-bearman":{"name":"Oliver Bearman","team":"Haas","num":"87","c1":"#E6002B","c2":"#FFFFFF"},"gabriel-bortoleto":{"name":"Gabriel Bortoleto","team":"Audi","num":"5","c1":"#43474D","c2":"#F50537"},"nico-hulkenberg":{"name":"Nico Hülkenberg","team":"Audi","num":"27","c1":"#43474D","c2":"#D8DBDE"},"carlos-sainz":{"name":"Carlos Sainz","team":"Williams","num":"55","c1":"#0B45C9","c2":"#F4F6FA"},"fernando-alonso":{"name":"Fernando Alonso","team":"Aston Martin","num":"14","c1":"#00594F","c2":"#CEDC00"},"alexander-albon":{"name":"Alexander Albon","team":"Williams","num":"23","c1":"#0B45C9","c2":"#4FC3F7"},"lance-stroll":{"name":"Lance Stroll","team":"Aston Martin","num":"18","c1":"#00594F","c2":"#FFFFFF"},"valtteri-bottas":{"name":"Valtteri Bottas","team":"Cadillac","num":"77","c1":"#26282C","c2":"#9CC7E8"},"sergio-perez":{"name":"Sergio Pérez","team":"Cadillac","num":"11","c1":"#26282C","c2":"#D7B65D"},"rafael-camara":{"name":"Rafael Câmara","team":"Haas","num":"50","c1":"#E6002B","c2":"#1B1D21"},"other-driver":{"name":"Any other driver","team":"Someone not listed here","num":"?","c1":"#6A7685","c2":"#D5DCE4"}},"teams":{"mercedes":{"name":"Mercedes","c1":"#00A79B","c2":"#101820","drivers":["kimi-antonelli","george-russell"]},"ferrari":{"name":"Ferrari","c1":"#D40019","c2":"#FFD400","drivers":["lewis-hamilton","charles-leclerc"]},"red-bull":{"name":"Red Bull Racing","c1":"#16264F","c2":"#FFC906","drivers":["max-verstappen","isack-hadjar"]},"mclaren":{"name":"McLaren","c1":"#FF8000","c2":"#14161A","drivers":["lando-norris","oscar-piastri"]},"racing-bulls":{"name":"Racing Bulls","c1":"#2348D8","c2":"#FFFFFF","drivers":["liam-lawson","arvid-lindblad"]},"alpine":{"name":"Alpine","c1":"#1673D9","c2":"#FF87BC","drivers":["pierre-gasly","franco-colapinto"]},"haas":{"name":"Haas","c1":"#E6002B","c2":"#FFFFFF","drivers":["oliver-bearman","rafael-camara"]},"audi":{"name":"Audi","c1":"#43474D","c2":"#F50537","drivers":["gabriel-bortoleto","nico-hulkenberg"]},"williams":{"name":"Williams","c1":"#0B45C9","c2":"#4FC3F7","drivers":["carlos-sainz","alexander-albon"]},"aston-martin":{"name":"Aston Martin","c1":"#00594F","c2":"#CEDC00","drivers":["fernando-alonso","lance-stroll"]},"cadillac":{"name":"Cadillac","c1":"#26282C","c2":"#D7B65D","drivers":["valtteri-bottas","sergio-perez"]}},"brands":{"porsche":{"name":"Porsche","c1":"#B1121D","c2":"#F3D9A4","match":["porsche"]},"bmw":{"name":"BMW","c1":"#1C69D4","c2":"#E22400","match":["bmw"]},"mercedes":{"name":"Mercedes-AMG","c1":"#2E3338","c2":"#00A79B","match":["mercedes"]},"audi":{"name":"Audi","c1":"#43474D","c2":"#F50537","match":["audi"]},"ferrari":{"name":"Ferrari","c1":"#D40019","c2":"#FFD400","match":["ferrari"]},"lamborghini":{"name":"Lamborghini","c1":"#5E8F00","c2":"#1D1D1D","match":["lamborghini"]},"aston-martin":{"name":"Aston Martin","c1":"#00594F","c2":"#CEDC00","match":["aston"]},"mclaren":{"name":"McLaren","c1":"#FF7A00","c2":"#1D1D1D","match":["mclaren"]},"ford":{"name":"Ford","c1":"#0A3D91","c2":"#FFFFFF","match":["ford"]},"chevrolet":{"name":"Chevrolet","c1":"#D99A00","c2":"#1D1D1D","match":["chevrolet","corvette","chevy"]},"toyota":{"name":"Toyota","c1":"#D9001F","c2":"#FFFFFF","match":["toyota","gr gt3","lexus"]},"dodge":{"name":"Dodge","c1":"#8A1538","c2":"#D7DADD","match":["dodge"]},"cadillac":{"name":"Cadillac","c1":"#26282C","c2":"#D7B65D","match":["cadillac"]},"genesis":{"name":"Genesis","c1":"#C4471F","c2":"#F1E3D3","match":["genesis"]},"lancia":{"name":"Lancia","c1":"#1E4E8C","c2":"#D9001F","match":["lancia"]},"skoda":{"name":"Škoda","c1":"#0E7A3A","c2":"#FFFFFF","match":["skoda"]},"pro":{"name":"Project Rally One","c1":"#5B2D90","c2":"#F5B335","match":["project rally","prospeed"]},"rmc":{"name":"RMC Motorsport","c1":"#C24A00","c2":"#1D1D1D","match":["rmc","rally1 spain"]},"other":{"name":"Any other brand","c1":"#6A7685","c2":"#D5DCE4","match":[]}}};

/* ---------- Run this once ---------- */

function setup() {
  sheet('Players'); sheet('Picks'); sheet('Sessions'); sheet('Sent');
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'hourly') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('hourly').timeBased().everyHours(1).create();
  loadSeason();
  console.log('Set-up finished. Emails left today: ' + MailApp.getRemainingDailyQuota());
}

/* ---------- The sheet ---------- */

var COLUMNS = {
  Players: ['id', 'name', 'email', 'joined', 'reminders', 'results', 'weekly', 'stopKey'],
  Picks: ['id', 'name', 'saved'],
  Sessions: ['key', 'id', 'created'],
  Sent: ['key', 'when'],
};

function sheet(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    var head = COLUMNS[name].concat(name === 'Picks' ? BUNDLED_SEASON.categories.map(function (c) { return c.id; }) : []);
    s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    s.setFrozenRows(1);
  }
  return s;
}

function readAll(name) {
  var values = sheet(name).getDataRange().getValues();
  var head = values.shift().map(String);
  return values.map(function (v, i) {
    var row = { _row: i + 2 };
    head.forEach(function (h, c) { row[h] = v[c]; });
    return row;
  }).filter(function (r) { return r.id || r.key; });
}

// Saved as plain text, so Google never turns a name like "May 5" into a date.
function writeRow(s, row, values) {
  s.getRange(row, 1, 1, values.length).setNumberFormat('@').setValues([values.map(String)]);
}

function addRow(name, obj) {
  var s = sheet(name);
  var head = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String);
  writeRow(s, s.getLastRow() + 1, head.map(function (h) { return obj[h] === undefined ? '' : obj[h]; }));
}

function setCells(name, row, obj) {
  var s = sheet(name);
  var head = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String);
  var extra = Object.keys(obj).filter(function (k) { return head.indexOf(k) < 0; });
  if (extra.length) { head = head.concat(extra); writeRow(s, 1, head); }
  var now = s.getRange(row, 1, 1, head.length).getValues()[0];
  writeRow(s, row, head.map(function (h, i) { return obj[h] === undefined ? now[i] : obj[h]; }));
}

function picksOf(row, season) {
  var out = {};
  if (!row) return out;
  season.categories.forEach(function (cat) {
    var v = String(row[cat.id] === undefined ? '' : row[cat.id]);
    if (!v) return;
    var pick = cat.type === 'one' ? v : v.split(', ');
    if (validPick(cat, pick)) out[cat.id] = pick;
  });
  return out;
}

/* ---------- Season and results, read from the website ---------- */

function fetchJson(file) {
  var r = UrlFetchApp.fetch(SITE + 'data/' + file + '?t=' + Date.now(), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error(file + ' answered ' + r.getResponseCode());
  return JSON.parse(r.getContentText());
}

// Kept for ten minutes. If the site can't be reached, the last good copy is used.
function loadSeason() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('season');
  if (hit) return JSON.parse(hit);
  var season = BUNDLED_SEASON;
  try {
    var live = fetchJson('season.json');
    if (live && live.categories && live.categories.length) {
      live.categories.forEach(function (c) { delete c.crews; delete c.source; delete c.market; });
      season = live;
      cache.put('season-backup', JSON.stringify(live), 21600);
    }
  } catch (e) {
    console.log('Using saved season: ' + e.message);
    var backup = cache.get('season-backup');
    if (backup) season = JSON.parse(backup);
  }
  cache.put('season', JSON.stringify(season), 600);
  return season;
}

function category(season, id) {
  return season.categories.filter(function (c) { return c.id === id; })[0];
}

/* ---------- What the website asks for ---------- */

function doGet() { return reply(league()); }

function doPost(e) {
  var out;
  try {
    var q = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var actions = { league: league, start: start, verify: verify, me: me, save: save, settings: settings, signout: signOut, leave: leave, stop: stop };
    if (!Object.prototype.hasOwnProperty.call(actions, q.a)) throw problem('unknown', 'That request was not understood.');
    out = q.a === 'league' ? league() : locked(function () { return actions[q.a](q); });
  } catch (err) {
    if (!err.code) console.error(err.stack || err);
    out = { ok: false, code: err.code || 'error', message: err.code ? err.message : 'Something went wrong. Try again in a minute.' };
  }
  return reply(out);
}

function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function problem(code, message) { var e = new Error(message); e.code = code; return e; }

function locked(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw problem('busy', 'The league is busy. Try again in a few seconds.');
  try { return fn(); } finally { lock.releaseLock(); }
}

function hash(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function cleanEmail(v) {
  var e = String(v || '').trim().toLowerCase();
  if (e.length > 120 || !/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e)) throw problem('email', 'Check that email address.');
  return e;
}

function cleanName(v) {
  var n = String(v || '').replace(/[^\p{L}\p{N} .'’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  if (n.length < 2 || !/^[\p{L}\p{N}]/u.test(n)) throw problem('name', 'Enter a name with at least 2 letters.');
  return n;
}

// Everyone's names, and their picks for predictions that have already closed.
function league() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('league');
  if (hit) { var l = JSON.parse(hit); l.now = Date.now(); return l; }
  var season = loadSeason();
  var now = Date.now();
  var picks = {};
  readAll('Picks').forEach(function (r) { picks[r.id] = picksOf(r, season); });
  var players = readAll('Players').map(function (p) {
    var mine = picks[p.id] || {};
    var shown = {};
    season.categories.forEach(function (c) { if (isLocked(c, now) && mine[c.id]) shown[c.id] = mine[c.id]; });
    return { id: String(p.id), name: String(p.name), done: Object.keys(mine).length, picks: shown };
  });
  var out = { ok: true, now: now, players: players };
  try { cache.put('league', JSON.stringify(out), 60); } catch (e) { /* Too big to keep. It is worked out again next time. */ }
  return out;
}

// Step 1 of signing in: email a 6-digit code.
function start(q) {
  var email = cleanEmail(q.email);
  var cache = CacheService.getScriptCache();
  var tries = Number(cache.get('sends:' + hash(email)) || 0);
  if (tries >= 5) throw problem('slow', 'Too many codes for this email. Try again in an hour.');
  if (MailApp.getRemainingDailyQuota() < 1) throw problem('quota', 'The league has sent all its emails for today. Try again tomorrow.');
  var known = readAll('Players').some(function (p) { return p.email === email; });
  if (!known && q.name) nameIsFree(cleanName(q.name));
  if (!known && readAll('Players').length >= MAX_PLAYERS) throw problem('full', 'This league is full.');
  var code = ('00000' + (parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % 1000000)).slice(-6);
  cache.put('sends:' + hash(email), String(tries + 1), 3600);
  cache.put('code:' + hash(email), JSON.stringify({ code: code, wrong: 0 }), 900);
  MailApp.sendEmail({
    to: email, name: 'Podium Picks 2027', subject: code + ' is your Podium Picks code',
    body: 'Your code is ' + code + '. It works for 15 minutes.\n\nIf you did not ask for this, ignore this email.',
    htmlBody: page('Your sign-in code', '<p style="font-size:38px;font-weight:800;letter-spacing:6px;margin:8px 0 12px">' + code + '</p><p>It works for 15 minutes. If you did not ask for this, ignore this email.</p>'),
  });
  return { ok: true };
}

function nameIsFree(name) {
  if (readAll('Players').some(function (p) { return String(p.name).toLowerCase() === name.toLowerCase(); })) throw problem('name', 'Someone already plays as ' + name + '. Add an initial.');
}

// Step 2: check the code, and create the player if they are new.
function verify(q) {
  var email = cleanEmail(q.email);
  var cache = CacheService.getScriptCache();
  var key = 'code:' + hash(email);
  var saved = JSON.parse(cache.get(key) || 'null');
  if (!saved) throw problem('code', 'That code has run out. Ask for a new one.');
  if (String(q.code || '').replace(/\D/g, '') !== saved.code) {
    saved.wrong++;
    if (saved.wrong >= 5) cache.remove(key); else cache.put(key, JSON.stringify(saved), 900);
    throw problem('code', saved.wrong >= 5 ? 'Too many wrong tries. Ask for a new code.' : 'That code is not right. Check the newest email.');
  }
  var player = readAll('Players').filter(function (p) { return p.email === email; })[0];
  if (!player) {
    if (!String(q.name || '').trim()) throw problem('new', 'You are new here. Add your name to join.');
    var name = cleanName(q.name);
    nameIsFree(name);
    player = { id: 'p' + Utilities.getUuid().slice(0, 8), name: name, email: email, joined: new Date().toISOString(), reminders: 'yes', results: 'yes', weekly: 'yes', stopKey: Utilities.getUuid() };
    addRow('Players', player);
    addRow('Picks', { id: player.id, name: name });
    cache.remove('league');
  }
  cache.remove(key);
  var token = Utilities.getUuid() + Utilities.getUuid();
  addRow('Sessions', { key: hash(token), id: player.id, created: new Date().toISOString() });
  var out = profile(player);
  out.token = token;
  return out;
}

function who(q) {
  var h = hash(String(q.token || ''));
  var s = readAll('Sessions').filter(function (r) { return r.key === h; })[0];
  var p = s && readAll('Players').filter(function (r) { return r.id === s.id; })[0];
  if (!p) throw problem('signin', 'Sign in again to save your picks.');
  return p;
}

function on(v) { return String(v).toLowerCase() !== 'no'; }

function profile(p) {
  var season = loadSeason();
  var row = readAll('Picks').filter(function (r) { return r.id === p.id; })[0];
  return { ok: true, now: Date.now(), me: { id: String(p.id), name: String(p.name), email: p.email, reminders: on(p.reminders), results: on(p.results), weekly: on(p.weekly) }, picks: picksOf(row, season) };
}

function me(q) { return profile(who(q)); }

// Save picks. Anything past its deadline is refused here, whatever the person's own clock says.
function save(q) {
  var p = who(q);
  var season = loadSeason();
  var now = Date.now();
  var write = {}, saved = [], refused = {};
  Object.keys(q.picks || {}).slice(0, 40).forEach(function (id) {
    var cat = category(season, id);
    if (!cat) refused[id] = 'unknown';
    else if (isLocked(cat, now)) refused[id] = 'locked';
    else if (!validPick(cat, q.picks[id])) refused[id] = 'incomplete';
    else { write[id] = cat.type === 'one' ? q.picks[id] : q.picks[id].join(', '); saved.push(id); }
  });
  if (saved.length) {
    var row = readAll('Picks').filter(function (r) { return r.id === p.id; })[0];
    if (!row) { addRow('Picks', { id: p.id, name: p.name }); row = readAll('Picks').filter(function (r) { return r.id === p.id; })[0]; }
    write.saved = new Date().toISOString();
    setCells('Picks', row._row, write);
    SpreadsheetApp.flush();
    CacheService.getScriptCache().remove('league');
  }
  var out = profile(p);
  out.saved = saved;
  out.refused = refused;
  return out;
}

function settings(q) {
  var p = who(q);
  var set = {};
  ['reminders', 'results', 'weekly'].forEach(function (k) { if (typeof q[k] === 'boolean') { set[k] = q[k] ? 'yes' : 'no'; p[k] = set[k]; } });
  if (q.name && cleanName(q.name) !== p.name) {
    var name = cleanName(q.name);
    if (name.toLowerCase() !== String(p.name).toLowerCase()) nameIsFree(name);
    set.name = name; p.name = name;
    var row = readAll('Picks').filter(function (r) { return r.id === p.id; })[0];
    if (row) setCells('Picks', row._row, { name: name });
    CacheService.getScriptCache().remove('league');
  }
  setCells('Players', p._row, set);
  return profile(p);
}

function dropRows(name, test) {
  var s = sheet(name);
  readAll(name).filter(test).map(function (r) { return r._row; }).reverse().forEach(function (n) { s.deleteRow(n); });
}

function signOut(q) {
  var h = hash(String(q.token || ''));
  dropRows('Sessions', function (r) { return r.key === h; });
  return { ok: true };
}

function leave(q) {
  var p = who(q);
  ['Sessions', 'Picks', 'Players'].forEach(function (n) { dropRows(n, function (r) { return r.id === p.id; }); });
  CacheService.getScriptCache().remove('league');
  return { ok: true };
}

// The "stop these emails" link.
function stop(q) {
  var p = readAll('Players').filter(function (r) { return r.id === q.id && r.stopKey === q.key; })[0];
  if (!p) throw problem('stop', 'That link is no longer valid.');
  setCells('Players', p._row, { reminders: 'no', results: 'no', weekly: 'no' });
  return { ok: true };
}

/* ---------- Emails, checked every hour ---------- */

function hourly() {
  locked(function () { sendDue(Date.now()); });
}

function sendDue(now) {
  var season = loadSeason();
  var results = { cats: {} };
  var scoresReady = true; // Never email a score without both the results and the odds.
  try { results = fetchJson('results.json'); season.odds = fetchJson('odds.json').cats || {}; } catch (e) { scoresReady = false; console.log('No scores this hour: ' + e.message); }
  var done = {};
  readAll('Sent').forEach(function (r) { done[r.key] = true; });
  var picks = {};
  readAll('Picks').forEach(function (r) { picks[r.id] = picksOf(r, season); });
  var players = readAll('Players').map(function (p) { p.picks = picks[p.id] || {}; return p; });
  var board = leaderboard(season, players, results);
  var place = {};
  board.forEach(function (r) { place[r.id] = r; });
  var left = MailApp.getRemainingDailyQuota() - KEEP_FOR_SIGN_IN;

  function send(p, keys, subject, html) {
    if (left <= 0) return; // Not marked as sent, so it goes out when more emails are allowed.
    try {
      MailApp.sendEmail({ to: p.email, name: 'Podium Picks 2027', subject: subject, htmlBody: page(subject, html, p), body: plain(html) + '\n\n' + SITE });
    } catch (e) { console.error('Could not email ' + p.name + ': ' + e.message); return; }
    left--;
    keys.forEach(function (k) { done[k] = true; addRow('Sent', { key: k, when: new Date(now).toISOString() }); });
  }

  players.forEach(function (p) {
    var closing = [], keys = [], closed = [], closedKeys = [], settled = [], settledKeys = [];
    season.categories.forEach(function (c) {
      var until = Date.parse(c.lockAt) - now;
      var r = (results.cats || {})[c.id] || {};
      // Not picked yet: one nudge three days out, one twelve hours out.
      if (on(p.reminders) && until > 0 && until <= 72 * HOUR && !p.picks[c.id] && now - Date.parse(p.joined) > 3 * HOUR) {
        var k = (until <= 12 * HOUR ? 'last' : 'soon') + ':' + c.id + ':' + p.id;
        if (!done[k]) { closing.push(c); keys.push(k); }
      }
      // Just closed: a copy of what they picked.
      var lk = 'closed:' + c.id + ':' + p.id;
      if (scoresReady && on(p.results) && until <= 0 && until > -36 * HOUR && p.picks[c.id] && !done[lk]) { closed.push(c); closedKeys.push(lk); }
      // Result confirmed.
      var rk = 'result:' + c.id + ':' + p.id;
      if (scoresReady && on(p.results) && r.status === 'final' && p.picks[c.id] && now - Date.parse(r.changedAt) < 5 * 24 * HOUR && !done[rk]) { settled.push(c); settledKeys.push(rk); }
    });

    if (closing.length) {
      var hours = Math.max(1, Math.round(Math.min.apply(null, closing.map(function (c) { return Date.parse(c.lockAt) - now; })) / HOUR));
      var time = hours <= 36 ? hours + (hours === 1 ? ' hour' : ' hours') : Math.round(hours / 24) + ' days';
      send(p, keys, closing.length === 1 ? closing[0].short + ' closes in ' + time : closing.length + ' predictions close in ' + time,
        '<p>You have not made ' + (closing.length === 1 ? 'this pick' : 'these picks') + ' yet:</p>' + closing.map(function (c) {
          return row(c.short, link('#/pick/' + c.id, 'Make this pick'));
        }).join('') + '<p>After that it scores 0, so take a guess even if you are not sure. Long shots pay the most.</p>');
    }
    if (closed.length) {
      send(p, closedKeys, closed.length === 1 ? closed[0].short + ' is locked in' : closed.length + ' of your picks are locked in',
        '<p>These can no longer be changed. Here is what you went with:</p>' + closed.map(function (c) { return row(c.short, esc(pickText(season, c, p.picks[c.id])) + '. Worth up to <b>' + pts(maxPoints(c, season.points, season.odds, p.picks[c.id])) + '</b>.'); }).join('') +
        '<p>' + link('#/results', 'See what everyone else picked') + '</p>');
    }
    if (settled.length) {
      var mine = place[p.id];
      var won = settled.reduce(function (n, c) { return n + mine.byCat[c.id].points; }, 0);
      var one = settled[0];
      send(p, settledKeys, settled.length === 1 ? one.short + ': you scored ' + pts(mine.byCat[one.id].points) : settled.length + ' results are in: you scored ' + pts(won),
        settled.map(function (c) {
          var r = results.cats[c.id];
          var s = mine.byCat[c.id];
          var what = c.type === 'one'
            ? esc(winnerText(season, c, r)) + ' won. You picked ' + esc(pickText(season, c, p.picks[c.id])) + (s.points ? '.' : ', which would have paid ' + s.max + '.')
            : 'Final standings confirmed.';
          return row(c.short, what + ' You scored <b>' + pts(s.points) + '</b>' + (c.type === 'one' ? '.' : ' out of ' + s.max + '.'));
        }).join('') + '<p>You are ' + ordinal(mine.place) + ' of ' + board.length + ' with ' + pts(mine.total) + '.</p><p>' + link('#/standings', 'See the standings') + '</p>');
    }
  });

  // Mondays, if anything changed in the last week: where everyone stands.
  var d = new Date(now);
  var fresh = season.categories.some(function (c) { var r = (results.cats || {})[c.id] || {}; return (r.status === 'live' || r.status === 'final') && now - Date.parse(r.changedAt) < 7 * 24 * HOUR; });
  if (scoresReady && d.getUTCDay() === 1 && d.getUTCHours() >= 13 && fresh && board.length > 1) {
    var week = d.toISOString().slice(0, 10);
    players.forEach(function (p) {
      var k = 'week:' + week + ':' + p.id;
      if (!on(p.weekly) || done[k] || !Object.keys(p.picks).length) return;
      var m = place[p.id];
      var top = board.slice(0, 5);
      if (top.indexOf(m) < 0) top = top.concat([m]);
      send(p, [k], 'You are ' + ordinal(m.place) + ' of ' + board.length + ' this week',
        top.map(function (r) { return row(r.place + '. ' + esc(r.name) + (r === m ? ' (you)' : ''), '<b>' + pts(r.total) + '</b>'); }).join('') +
        '<p>' + pts(m.settled) + ' of yours ' + (m.settled === 1 ? 'is' : 'are') + ' locked in. The rest can still move as the championships go on.</p><p>' + link('#/standings', 'See the full standings') + '</p>');
    });
  }
}

function pts(n) { return n + (n === 1 ? ' point' : ' points'); }
function ordinal(n) { var t = n % 100; return n + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function entry(season, cat, id) { return ((cat.kind === 'driver' ? season.drivers : cat.kind === 'team' ? season.teams : season.brands)[id] || {}).name || id; }
function pickText(season, cat, pick) {
  if (cat.type === 'one') return entry(season, cat, pick);
  return pick.slice(0, 3).map(function (id, i) { return (i + 1) + '. ' + entry(season, cat, id); }).join(', ') + ' and ' + (pick.length - 3) + ' more';
}
function winnerText(season, cat, r) {
  return r.winner && r.winner.indexOf('other') !== 0 && r.winner !== 'not-listed' ? entry(season, cat, r.winner) : r.winnerName || 'Someone else';
}
function link(hashPath, label) { return '<a href="' + SITE + hashPath + '" style="color:#0A46C7;font-weight:700">' + label + '</a>'; }
function row(left, right) { return '<p style="margin:0;padding:12px 0;border-top:1px solid #D5DCE8"><b>' + left + '</b><br>' + right + '</p>'; }
function plain(html) { return html.replace(/<br>|<\/p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').trim(); }

function page(title, html, p) {
  var foot = p ? '<p style="font-size:13px;color:#51637A;padding:0 24px">You get this because you entered Podium Picks 2027. <a style="color:#51637A" href="' + SITE + '#/me">Choose which emails you get</a> or <a style="color:#51637A" href="' + SITE + '#/stop/' + p.id + '/' + p.stopKey + '">stop them all</a>.</p>' : '';
  return '<div style="background:#E8EDF7;padding:24px 12px;font-family:Verdana,Arial,sans-serif;font-size:16px;line-height:1.5;color:#0E1B33"><div style="max-width:520px;margin:auto">' +
    '<div style="background:#15171A;color:#FFE600;padding:14px 24px;font-weight:800;font-size:18px;border-radius:8px 8px 0 0">Podium Picks 2027</div>' +
    '<div style="background:#fff;padding:20px 24px;border-radius:0 0 8px 8px"><h1 style="font-size:22px;line-height:1.25;margin:0 0 12px">' + esc(title) + '</h1>' + html + '</div>' + foot + '</div></div>';
}

/* ---------- Scoring rules, copied from the website ---------- */

// Scoring rules. The website and the email sender both use this one file.
//
// Winner picks follow the odds: 10 divided by the chance, from 10 up to 200 points. A 1 in 4 chance pays 40.
//   Every prediction has odds: from a prediction market, else sportsbooks, else an estimate from past results.
//   The flat rate (`points.winner`) is only a safety net for a prediction with no odds at all.
//   The odds stop moving when a prediction closes, so the same pick pays everyone the same.
// Order picks (F1 drivers, NASCAR): 5 for the exact place, 3 if one place off, 1 if two places off.
//   First place is the champion, so getting it exactly right pays by the odds instead.
//   F1 constructors has half as many rows, so its place points are doubled.
//   NASCAR adds 2 for every driver you put in the top 16 who is in the top 16.

function rowPoints(distance, points) {
  return distance === 0 ? points.exact : distance === 1 ? points.one : distance === 2 ? points.two : 0;
}

// Points for a chance between 0 and 1.
function oddsPoints(chance, points) {
  if (!(chance > 0)) return points.max;
  return Math.min(points.max, Math.max(points.min, Math.round(points.perChance / chance)));
}

// What picking `id` to win is worth. `odds` is { category: { chances: { id: chance } } }.
function winnerPoints(cat, id, points, odds) {
  var market = odds && odds[cat.id] && odds[cat.id].chances;
  if (market) return oddsPoints(market[id], points);
  return cat.type === 'one' ? points.winner : points.exact * (cat.double ? 2 : 1);
}

// The real finishing order, limited to the entries people could pick from.
function realOrder(cat, result) {
  if (!result || !result.order) return [];
  if (cat.type === 'top16') return result.order.slice(0, cat.size);
  return result.order.filter(function (id) { return cat.options.indexOf(id) >= 0; });
}

// The most a pick could score. Without a pick, the most a flat-rate pick could score.
function maxPoints(cat, points, odds, pick) {
  if (cat.type === 'one') return pick ? winnerPoints(cat, pick, points, odds) : points.winner;
  var rows = cat.type === 'top16' ? cat.size : cat.options.length;
  var each = points.exact * (cat.double ? 2 : 1);
  return (pick ? winnerPoints(cat, pick[0], points, odds) : each) + (rows - 1) * each + (cat.type === 'top16' ? rows * points.inTop16 : 0);
}

function hasResult(cat, result) {
  if (!result || (result.status !== 'live' && result.status !== 'final')) return false;
  return cat.type === 'one' ? !!result.winner : !!(result.order && result.order.length);
}

// Points for one prediction. `rows` explains each line of an order pick.
function scoreCategory(cat, pick, result, points, odds) {
  var out = { points: 0, max: maxPoints(cat, points, odds, pick), scored: hasResult(cat, result), final: !!result && result.status === 'final', rows: null };
  if (!out.scored || !pick) return out;
  if (cat.type === 'one') {
    out.points = pick === result.winner ? winnerPoints(cat, pick, points, odds) : 0;
    return out;
  }
  var real = realOrder(cat, result);
  out.rows = pick.map(function (id, i) {
    var at = real.indexOf(id);
    var p = at < 0 ? 0 : rowPoints(Math.abs(at - i), points) * (cat.double ? 2 : 1);
    if (i === 0 && at === 0) p = winnerPoints(cat, id, points, odds);
    if (cat.type === 'top16' && at >= 0) p += points.inTop16;
    out.points += p;
    return { id: id, picked: i + 1, actual: at < 0 ? null : at + 1, points: p };
  });
  return out;
}

function scorePlayer(season, picks, results) {
  var total = 0, settled = 0, byCat = {};
  season.categories.forEach(function (cat) {
    var s = scoreCategory(cat, (picks || {})[cat.id], ((results || {}).cats || {})[cat.id], season.points, season.odds);
    byCat[cat.id] = s;
    total += s.points;
    if (s.final) settled += s.points;
  });
  return { total: total, settled: settled, byCat: byCat };
}

// Everyone, best first. Equal points share a place.
function leaderboard(season, players, results) {
  var rows = players.map(function (p) {
    var s = scorePlayer(season, p.picks, results);
    return { id: p.id, name: p.name, done: p.done, total: s.total, settled: s.settled, byCat: s.byCat };
  });
  rows.sort(function (a, b) { return b.total - a.total || b.settled - a.settled || a.name.localeCompare(b.name); });
  rows.forEach(function (r, i) { r.place = i && rows[i - 1].total === r.total ? rows[i - 1].place : i + 1; });
  return rows;
}

// Is this a complete, valid pick for the category? Used before saving.
function validPick(cat, pick) {
  if (cat.type === 'one') return typeof pick === 'string' && cat.options.indexOf(pick) >= 0;
  var need = cat.type === 'top16' ? cat.size : cat.options.length;
  if (!Array.isArray(pick) || pick.length !== need) return false;
  var seen = {};
  return pick.every(function (id) {
    if (typeof id !== 'string' || cat.options.indexOf(id) < 0 || seen[id]) return false;
    seen[id] = true;
    return true;
  });
}

function isLocked(cat, nowMs) { return nowMs >= Date.parse(cat.lockAt); }



