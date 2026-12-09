import { ADDITIONAL_CITY_EXPERIENCES_COPY } from "./cityExperiencesAdditional.js";
import { BATCH_THREE_CITY_EXPERIENCES_COPY } from "./cityExperiencesBatchThree.js";
import { BATCH_FOUR_CITY_EXPERIENCES_COPY, BATCH_FOUR_EXPERIENCE_NOTES } from "./cityExperiencesBatchFour.js";
import { BATCH_FIVE_CITY_EXPERIENCES_COPY, BATCH_FIVE_EXPERIENCE_NOTES } from "./cityExperiencesBatchFive.js";
import { USA_BATCH_ONE_COPY, USA_BATCH_ONE_NOTES } from "./cityExperiencesUsaOne.js";
import { USA_BATCH_TWO_COPY, USA_BATCH_TWO_NOTES } from "./cityExperiencesUsaTwo.js";
import { USA_BATCH_THREE_COPY, USA_BATCH_THREE_NOTES } from "./cityExperiencesUsaThree.js";
import { SPAIN_EXPERIENCES_COPY, SPAIN_EXPERIENCE_NOTES } from "./cityExperiencesSpain.js";
import { UK_EXPERIENCES_COPY, UK_EXPERIENCE_NOTES } from "./cityExperiencesUk.js";
import { CANADA_EXPERIENCES_COPY, CANADA_EXPERIENCE_NOTES } from "./cityExperiencesCanada.js";
import { FRANCE_EXPERIENCES_COPY, FRANCE_EXPERIENCE_NOTES } from "./cityExperiencesFrance.js";
import { ITALY_EXPERIENCES_COPY, ITALY_EXPERIENCE_NOTES } from "./cityExperiencesItaly.js";
import { EUROPE_TWO_EXPERIENCES_COPY, EUROPE_TWO_EXPERIENCE_NOTES } from "./cityExperiencesEuropeTwo.js";
import { TOKYO_EXPERIENCES_COPY, TOKYO_EXPERIENCE_NOTES } from "./cityExperiencesTokyo.js";

const languages = ["en", "es", "fr", "de", "pt"];
const details = {
  audio: ["Self-guided audio walk", "Paseo autoguiado con audio", "Promenade audio autonome", "Selbstgeführter Audiorundgang", "Passeio autónomo com áudio"],
  game: ["Digital game · remote host", "Juego digital · anfitrión remoto", "Jeu numérique · animateur à distance", "Digitales Spiel · Remote-Host", "Jogo digital · anfitrião remoto"],
  temples: ["Guided tour · entrance fees extra", "Visita guiada · entradas aparte", "Visite guidée · entrées en supplément", "Führung · Eintritte extra", "Visita guiada · entradas à parte"],
  dinner: ["Dinner cruise", "Crucero con cena", "Dîner-croisière", "Dinnerfahrt", "Cruzeiro com jantar"],
  museum: ["Museum admission", "Entrada al museo", "Entrée au musée", "Museumseintritt", "Entrada no museu"],
  admission: ["Admission ticket", "Entrada", "Billet d’entrée", "Eintrittsticket", "Bilhete de entrada"],
  guided: ["Guided tour", "Visita guiada", "Visite guidée", "Geführte Tour", "Visita guiada"],
  cruise: ["Sightseeing cruise", "Crucero panorámico", "Croisière panoramique", "Panoramafahrt", "Cruzeiro panorâmico"],
  show: ["Live performance", "Espectáculo en directo", "Spectacle en direct", "Live-Aufführung", "Espetáculo ao vivo"],
  daytrip: ["Day trip from {city}", "Excursión desde {city}", "Excursion depuis {city}", "Tagesausflug ab {city}", "Excursão a partir de {city}"],
};
const notes = {
  audio: ["Check narration language, app requirements and activation instructions. Bring your own phone and headphones.", "Comprueba el idioma, la aplicación y las instrucciones de activación. Lleva tu teléfono y auriculares.", "Vérifiez langue, application et activation. Prévoyez votre téléphone et vos écouteurs.", "Prüfe Audiosprache, App und Aktivierung. Bring dein Smartphone und Kopfhörer mit.", "Confirme o idioma, a aplicação e a ativação. Leve o seu telefone e auscultadores."],
  game: ["A charged smartphone, GPS and mobile data are needed. Confirm remote-host contact, meeting point and island travel before booking.", "Necesitas teléfono cargado, GPS y datos móviles. Confirma el contacto remoto, el inicio y el viaje a la isla antes de reservar.", "Téléphone chargé, GPS et données mobiles nécessaires. Confirmez le contact distant, le départ et le trajet vers l’île avant de réserver.", "Du brauchst ein geladenes Smartphone, GPS und mobile Daten. Bestätige Remote-Kontakt, Startpunkt und Inselanreise vor der Buchung.", "Precisa de telefone carregado, GPS e dados móveis. Confirme o contacto remoto, o início e a viagem até à ilha antes de reservar."],
  temples: ["Site entrances cost extra. Check the dress code and accessibility; this tour is not wheelchair accessible.", "Las entradas se pagan aparte. Consulta la vestimenta y la accesibilidad; el recorrido no es accesible en silla de ruedas.", "Les entrées sont en supplément. Vérifiez la tenue et l’accessibilité ; ce circuit n’est pas accessible en fauteuil roulant.", "Eintritte kosten extra. Prüfe Kleiderordnung und Zugänglichkeit; diese Tour ist nicht rollstuhlgerecht.", "As entradas são pagas à parte. Consulte o vestuário e a acessibilidade; o passeio não é acessível a cadeiras de rodas."],
  dinner: ["Check the pier, menu, dietary options and drinks included before booking.", "Comprueba el muelle, el menú, las opciones alimentarias y las bebidas incluidas antes de reservar.", "Vérifiez le quai, le menu, les régimes alimentaires pris en charge et les boissons comprises.", "Prüfe Anlegestelle, Menü, Ernährungsoptionen und enthaltene Getränke vor der Buchung.", "Confirme o cais, o menu, as opções alimentares e as bebidas incluídas antes de reservar."],
  museum: ["Check the entrance instructions and included exhibitions before booking.", "Comprueba el acceso y las exposiciones incluidas antes de reservar.", "Vérifiez les consignes d’entrée et les expositions incluses avant de réserver.", "Prüfe vor der Buchung den Einlass und die enthaltenen Ausstellungen.", "Confirme as instruções de entrada e as exposições incluídas antes de reservar."],
  admission: ["Check exactly what your selected ticket includes.", "Comprueba qué incluye exactamente la entrada elegida.", "Vérifiez précisément ce que comprend le billet choisi.", "Prüfe genau, was dein gewähltes Ticket beinhaltet.", "Confirme exatamente o que inclui o bilhete escolhido."],
  guided: ["Check the guiding language and meeting point for your departure.", "Comprueba el idioma y el punto de encuentro de tu salida.", "Vérifiez la langue et le point de rendez-vous du départ choisi.", "Prüfe Sprache und Treffpunkt für deinen Termin.", "Confirme o idioma e o ponto de encontro da sua partida."],
  cruise: ["Check the boarding point, route and departure time.", "Comprueba el embarque, el recorrido y la hora de salida.", "Vérifiez le point d’embarquement, le parcours et l’heure de départ.", "Prüfe Anlegestelle, Route und Abfahrtszeit.", "Confirme o embarque, o percurso e a hora de partida."],
  show: ["Choose a performance time and check the included drinks.", "Elige un horario y comprueba las bebidas incluidas.", "Choisissez un horaire et vérifiez les boissons incluses.", "Wähle eine Vorstellung und prüfe die enthaltenen Getränke.", "Escolha um horário e confirme as bebidas incluídas."],
  daytrip: ["Check the meeting point and which entrance tickets are included.", "Comprueba el punto de encuentro y qué entradas están incluidas.", "Vérifiez le rendez-vous et les billets d’entrée inclus.", "Prüfe Treffpunkt und enthaltene Eintrittskarten.", "Confirme o ponto de encontro e os bilhetes de entrada incluídos."],
};

// Every row contains individually written EN, ES, FR, DE and PT title/description pairs.
const cities = {
  ...ADDITIONAL_CITY_EXPERIENCES_COPY,
  ...BATCH_THREE_CITY_EXPERIENCES_COPY,
  ...BATCH_FOUR_CITY_EXPERIENCES_COPY,
  ...BATCH_FIVE_CITY_EXPERIENCES_COPY,
  ...USA_BATCH_ONE_COPY,
  ...USA_BATCH_TWO_COPY,
  ...USA_BATCH_THREE_COPY,
  ...SPAIN_EXPERIENCES_COPY,
  ...UK_EXPERIENCES_COPY,
  ...CANADA_EXPERIENCES_COPY,
  ...FRANCE_EXPERIENCES_COPY,
  ...ITALY_EXPERIENCES_COPY,
  ...EUROPE_TWO_EXPERIENCES_COPY,
  ...TOKYO_EXPERIENCES_COPY,
  paris: {
    names: ["Paris", "París", "Paris", "Paris", "Paris"],
    intros: ["Great art, a view from the tower and Paris from the river. Four classic stops worth making time for.", "Grandes obras, vistas desde la torre y París desde el río. Cuatro clásicos a los que dedicar tiempo.", "De grandes œuvres, la vue depuis la tour et Paris côté fleuve. Quatre classiques auxquels consacrer du temps.", "Große Kunst, der Blick vom Turm und Paris vom Fluss aus. Vier Klassiker, für die sich Zeit lohnt.", "Grandes obras, a vista da torre e Paris a partir do rio. Quatro clássicos aos quais vale a pena dedicar tempo."],
    items: [
      ["louvre", "museum", [
        ["Make time for the Louvre", "Give the Louvre room in your day. Explore the museum’s collections without trying to turn every gallery into a race."],
        ["Dedica tiempo al Louvre", "Reserva un buen rato para el Louvre. Recorre sus colecciones sin convertir cada sala en una carrera por verlo todo."],
        ["Prenez le temps du Louvre", "Gardez une vraie place pour le Louvre dans votre journée. Explorez ses collections sans transformer chaque salle en course."],
        ["Nimm dir Zeit für den Louvre", "Gib dem Louvre Raum in deinem Tag. Erkunde seine Sammlungen, ohne jede Galerie zum nächsten Punkt einer Checkliste zu machen."],
        ["Reserve tempo para o Louvre", "Dê espaço ao Louvre no seu dia. Explore as coleções sem transformar cada galeria numa corrida para ver tudo."],
      ]],
      ["eiffel-tower", "guided", [
        ["Paris from the Eiffel Tower summit", "Head up by lift with a local guide and see Paris from the tower’s summit. This is the guided summit-access listing."],
        ["París desde la cima de la Torre Eiffel", "Sube en ascensor con un guía local y contempla París desde la cima. Esta oferta corresponde a la visita guiada con acceso a la cumbre."],
        ["Paris depuis le sommet de la tour Eiffel", "Montez en ascenseur avec un guide local et découvrez Paris depuis le sommet. Cette offre comprend l’accès guidé au sommet."],
        ["Paris vom Gipfel des Eiffelturms", "Fahre mit einem lokalen Guide im Aufzug nach oben und blicke vom Gipfel über Paris. Dieses Angebot umfasst den geführten Gipfelzugang."],
        ["Paris do topo da Torre Eiffel", "Suba de elevador com um guia local e veja Paris do topo da torre. Esta oferta corresponde à visita guiada com acesso ao topo."],
      ]],
      ["seine-cruise", "cruise", [
        ["See Paris from the Seine", "Rest your feet and let the river set the pace. This Bateaux Parisiens sightseeing cruise includes commentary along the way."],
        ["Descubre París desde el Sena", "Descansa los pies y deja que el río marque el ritmo. Este crucero panorámico de Bateaux Parisiens incluye comentarios durante el recorrido."],
        ["Découvrez Paris depuis la Seine", "Reposez vos pieds et laissez le fleuve donner le rythme. Cette croisière Bateaux Parisiens propose des commentaires pendant le parcours."],
        ["Paris von der Seine aus", "Gönn deinen Füßen eine Pause und lass den Fluss das Tempo bestimmen. Diese Bateaux-Parisiens-Rundfahrt bietet Kommentare unterwegs."],
        ["Veja Paris a partir do Sena", "Descanse os pés e deixe o rio marcar o ritmo. Este cruzeiro panorâmico da Bateaux Parisiens inclui comentários durante o percurso."],
      ]],
      ["orsay", "museum", [
        ["An art-filled afternoon at Musée d’Orsay", "Spend a few hours with the art at Musée d’Orsay, inside its remarkable former railway station. A different museum mood from the Louvre."],
        ["Una tarde de arte en el Musée d’Orsay", "Dedica unas horas al arte del Musée d’Orsay, instalado en una antigua estación de tren. Una experiencia de museo distinta a la del Louvre."],
        ["Un après-midi d’art au musée d’Orsay", "Accordez quelques heures aux œuvres du musée d’Orsay, dans son ancienne gare remarquable. Une autre ambiance que celle du Louvre."],
        ["Ein Kunstnachmittag im Musée d’Orsay", "Verbringe ein paar Stunden mit Kunst im Musée d’Orsay, untergebracht in einem ehemaligen Bahnhof. Eine andere Museumsatmosphäre als im Louvre."],
        ["Uma tarde de arte no Musée d’Orsay", "Dedique algumas horas à arte do Musée d’Orsay, instalado numa antiga estação ferroviária. Uma experiência diferente da do Louvre."],
      ]],
    ],
  },
  london: {
    names: ["London", "Londres", "Londres", "London", "Londres"],
    intros: ["A skyline view, royal history and familiar faces. Four well-known London attractions to work into your stay.", "Vistas, historia real y caras conocidas. Cuatro atracciones emblemáticas de Londres para incluir en tu estancia.", "Un panorama, l’histoire royale et des visages familiers. Quatre attractions londoniennes à intégrer à votre séjour.", "Ein Blick über die Stadt, königliche Geschichte und bekannte Gesichter. Vier Londoner Klassiker für deinen Aufenthalt.", "Vistas da cidade, história real e rostos conhecidos. Quatro atrações de Londres para incluir na sua estadia."],
    items: [
      ["london-eye", "admission", [
        ["London from the London Eye", "Watch the Thames and central London open up beneath you. The London Eye puts a different scale on the streets you have been exploring."],
        ["Londres desde el London Eye", "Contempla el Támesis y el centro de Londres bajo tus pies. El London Eye da otra escala a las calles que has estado recorriendo."],
        ["Londres depuis le London Eye", "Regardez la Tamise et le centre de Londres se déployer sous vos pieds. Le London Eye donne une autre échelle aux rues parcourues."],
        ["London vom London Eye aus", "Blicke auf die Themse und das Zentrum hinunter. Das London Eye gibt den Straßen, die du erkundet hast, einen anderen Maßstab."],
        ["Londres a partir do London Eye", "Veja o Tamisa e o centro de Londres sob os seus pés. O London Eye dá outra escala às ruas que tem explorado."],
      ]],
      ["tower-london", "admission", [
        ["Step into the Tower of London", "Set aside time for London’s historic riverside fortress. Explore a royal landmark that feels very different from the modern city around it."],
        ["Entra en la Torre de Londres", "Reserva tiempo para la histórica fortaleza junto al río. Descubre un lugar real muy distinto de la ciudad moderna que lo rodea."],
        ["Entrez dans la tour de Londres", "Gardez du temps pour cette forteresse historique au bord du fleuve. Un lieu royal bien différent de la ville moderne qui l’entoure."],
        ["Ein Besuch im Tower of London", "Nimm dir Zeit für Londons historische Festung am Fluss. Erkunde einen königlichen Ort, der einen Kontrast zur modernen Stadt bildet."],
        ["Entre na Torre de Londres", "Reserve tempo para a fortaleza histórica junto ao rio. Explore um lugar real muito diferente da cidade moderna à sua volta."],
      ]],
      ["tussauds-london", "admission", [
        ["Familiar faces at Madame Tussauds", "Make room for a lighter stop among the famous wax figures. Madame Tussauds is a chance to trade another monument for a few playful photographs."],
        ["Caras conocidas en Madame Tussauds", "Añade una parada más desenfadada entre sus famosas figuras de cera. Cambia otro monumento por unas cuantas fotos divertidas."],
        ["Visages familiers chez Madame Tussauds", "Prévoyez une étape plus légère parmi les célèbres figures de cire. Remplacez un monument de plus par quelques photos amusantes."],
        ["Bekannte Gesichter bei Madame Tussauds", "Plane einen leichteren Zwischenstopp zwischen berühmten Wachsfiguren. Tausche ein weiteres Denkmal gegen ein paar verspielte Fotos."],
        ["Rostos conhecidos no Madame Tussauds", "Inclua uma paragem mais descontraída entre as famosas figuras de cera. Troque mais um monumento por algumas fotografias divertidas."],
      ]],
      ["westminster", "admission", [
        ["Inside Westminster Abbey", "Explore the abbey behind so many chapters of royal history. Give the building and its details time beyond a photograph from the street."],
        ["Dentro de la Abadía de Westminster", "Descubre la abadía que protagoniza tantos capítulos de la historia real. Dedica tiempo al edificio más allá de la foto desde la calle."],
        ["À l’intérieur de l’abbaye de Westminster", "Découvrez l’abbaye liée à tant de chapitres de l’histoire royale. Prenez le temps d’observer le bâtiment au-delà de la photo depuis la rue."],
        ["Ein Blick in Westminster Abbey", "Erkunde die Abtei hinter vielen Kapiteln königlicher Geschichte. Nimm dir für das Gebäude mehr Zeit als nur für ein Foto von der Straße."],
        ["Dentro da Abadia de Westminster", "Descubra a abadia ligada a tantos capítulos da história real. Dedique tempo ao edifício para além da fotografia tirada da rua."],
      ]],
    ],
  },
  berlin: {
    names: ["Berlin", "Berlín", "Berlin", "Berlin", "Berlim"],
    intros: ["Berlin from above, from the water and through its history. Four ways to add context to the city beyond its nightlife.", "Berlín desde arriba, desde el agua y a través de su historia. Cuatro formas de conocer la ciudad más allá de la noche.", "Berlin d’en haut, depuis l’eau et à travers son histoire. Quatre façons de découvrir la ville au-delà de sa vie nocturne.", "Berlin von oben, vom Wasser und durch seine Geschichte. Vier Wege, die Stadt jenseits des Nachtlebens kennenzulernen.", "Berlim vista de cima, da água e através da história. Quatro formas de conhecer a cidade para além da noite."],
    items: [
      ["tv-tower", "admission", [
        ["Berlin from the TV Tower", "Head to the observation deck for a wider view of Berlin. Pick out the city’s neighbourhoods before returning to explore them at street level."],
        ["Berlín desde la Torre de Televisión", "Sube al mirador para ver Berlín con otra perspectiva. Localiza sus barrios antes de volver a recorrerlos a pie."],
        ["Berlin depuis la tour de télévision", "Montez à l’observatoire pour prendre du recul sur Berlin. Repérez les quartiers avant de retourner les explorer à pied."],
        ["Berlin vom Fernsehturm aus", "Blicke von der Aussichtsplattform über Berlin. Entdecke die Stadtviertel von oben, bevor du sie wieder auf Straßenhöhe erkundest."],
        ["Berlim a partir da Torre de Televisão", "Suba ao miradouro para ver Berlim de outra perspetiva. Identifique os bairros antes de voltar a explorá-los a pé."],
      ]],
      ["spree-cruise", "cruise", [
        ["An hour on the Spree", "See Berlin from the river on a one-hour cruise with a live guide in German and English. A seated break with the city still moving past."],
        ["Una hora por el Spree", "Descubre Berlín desde el río en un crucero de una hora con guía en directo en alemán e inglés. Un descanso sentado mientras la ciudad pasa."],
        ["Une heure sur la Spree", "Découvrez Berlin depuis le fleuve lors d’une croisière d’une heure avec un guide en allemand et en anglais. Une pause assise sans quitter la découverte."],
        ["Eine Stunde auf der Spree", "Sieh Berlin vom Wasser bei einer einstündigen Fahrt mit Live-Guide auf Deutsch und Englisch. Eine Pause im Sitzen, während die Stadt vorbeizieht."],
        ["Uma hora no Spree", "Veja Berlim do rio num cruzeiro de uma hora com guia ao vivo em alemão e inglês. Uma pausa sentada enquanto a cidade passa."],
      ]],
      ["ddr-museum", "museum", [
        ["Everyday life at the DDR Museum", "Look beyond the Cold War headlines at a museum focused on everyday life in East Germany. A useful counterpoint to Berlin’s bigger monuments."],
        ["La vida cotidiana en el Museo de la RDA", "Mira más allá de los titulares de la Guerra Fría en un museo dedicado a la vida cotidiana de Alemania Oriental. Otro enfoque frente a los grandes monumentos."],
        ["Le quotidien au musée de la RDA", "Allez au-delà des grands récits de la guerre froide dans ce musée consacré à la vie quotidienne en Allemagne de l’Est. Un complément aux grands monuments."],
        ["Alltag im DDR Museum", "Blicke hinter die Schlagzeilen des Kalten Kriegs in einem Museum über den Alltag in der DDR. Eine Ergänzung zu Berlins großen Denkmälern."],
        ["O quotidiano no Museu da RDA", "Vá além das grandes notícias da Guerra Fria num museu dedicado à vida quotidiana na Alemanha Oriental. Um complemento aos grandes monumentos de Berlim."],
      ]],
      ["berlin-history", "guided", [
        ["Berlin’s Third Reich and Cold War history", "Connect the city’s sites with their stories on a two-hour guided walk. This route focuses on the Third Reich and the Cold War."],
        ["Berlín: Tercer Reich y Guerra Fría", "Relaciona los lugares de la ciudad con sus historias en un paseo guiado de dos horas centrado en el Tercer Reich y la Guerra Fría."],
        ["Berlin, du Troisième Reich à la guerre froide", "Reliez les lieux de la ville à leur histoire lors d’une promenade guidée de deux heures consacrée au Troisième Reich et à la guerre froide."],
        ["Berlin zwischen NS-Zeit und Kaltem Krieg", "Verbinde die Orte der Stadt mit ihren Geschichten bei einem zweistündigen Rundgang. Die Route widmet sich der NS-Zeit und dem Kalten Krieg."],
        ["Berlim: Terceiro Reich e Guerra Fria", "Ligue os lugares da cidade às suas histórias num passeio guiado de duas horas centrado no Terceiro Reich e na Guerra Fria."],
      ]],
    ],
  },
  lisbon: {
    names: ["Lisbon", "Lisboa", "Lisbonne", "Lissabon", "Lisboa"],
    intros: ["Marine life, fado, Belém and a day in Sintra. Four popular choices with very different rhythms.", "Vida marina, fado, Belém y un día en Sintra. Cuatro opciones populares con ritmos muy distintos.", "Vie marine, fado, Belém et une journée à Sintra. Quatre choix populaires aux rythmes bien différents.", "Meeresleben, Fado, Belém und ein Tag in Sintra. Vier beliebte Ziele mit ganz unterschiedlichem Tempo.", "Vida marinha, fado, Belém e um dia em Sintra. Quatro escolhas populares com ritmos bem diferentes."],
    items: [
      ["oceanario", "admission", [
        ["A visit to Oceanário de Lisboa", "Make room for Lisbon’s oceanarium and its marine life. An indoor change of pace from the hills, trams and viewpoints."],
        ["Una visita al Oceanário de Lisboa", "Reserva tiempo para el oceanario y su vida marina. Una pausa bajo techo entre cuestas, tranvías y miradores."],
        ["Une visite à l’Oceanário de Lisboa", "Gardez du temps pour l’océanarium et sa vie marine. Une autre ambiance, à l’intérieur, entre les collines, tramways et belvédères."],
        ["Ein Besuch im Oceanário de Lisboa", "Nimm dir Zeit für Lissabons Ozeanarium und seine Meeresbewohner. Ein anderer Rhythmus zwischen Hügeln, Straßenbahnen und Aussichtspunkten."],
        ["Uma visita ao Oceanário de Lisboa", "Reserve tempo para o Oceanário e a sua vida marinha. Uma mudança de ritmo entre as colinas, os elétricos e os miradouros."],
      ]],
      ["fado", "show", [
        ["An evening of fado and port", "Listen to live fado in historic Lisbon with port wine included in this listing. Give the music a place in your evening before deciding what comes next."],
        ["Una noche de fado y oporto", "Escucha fado en directo en la Lisboa histórica, con vino de oporto incluido en esta oferta. Da espacio a la música antes de decidir cómo sigue la noche."],
        ["Une soirée de fado et de porto", "Écoutez du fado en direct dans Lisbonne historique, avec du porto inclus dans cette offre. Laissez une place à la musique avant la suite de la soirée."],
        ["Ein Abend mit Fado und Portwein", "Höre Live-Fado im historischen Lissabon, mit Portwein in diesem Angebot. Gib der Musik Raum, bevor du entscheidest, wie der Abend weitergeht."],
        ["Uma noite de fado e vinho do Porto", "Ouça fado ao vivo na Lisboa histórica, com vinho do Porto incluído nesta oferta. Dê espaço à música antes de decidir como continua a noite."],
      ]],
      ["jeronimos", "admission", [
        ["Belém’s Jerónimos Monastery", "Build a Belém afternoon around a visit to Jerónimos Monastery. Take time for its architecture rather than treating the building as another quick photo stop."],
        ["El Monasterio de los Jerónimos en Belém", "Organiza una tarde en Belém alrededor del Monasterio de los Jerónimos. Dedica tiempo a su arquitectura en lugar de limitarte a otra foto rápida."],
        ["Le monastère des Hiéronymites à Belém", "Organisez un après-midi à Belém autour du monastère des Hiéronymites. Prenez le temps d’observer son architecture plutôt que de passer pour une photo."],
        ["Das Hieronymitenkloster in Belém", "Plane einen Nachmittag in Belém rund um das Hieronymitenkloster. Nimm dir Zeit für seine Architektur statt nur für einen schnellen Fotostopp."],
        ["O Mosteiro dos Jerónimos em Belém", "Organize uma tarde em Belém em torno de uma visita aos Jerónimos. Dedique tempo à arquitetura em vez de fazer apenas mais uma paragem para fotografar."],
      ]],
      ["sintra", "daytrip", [
        ["Sintra, Pena and Quinta da Regaleira", "Leave the city for a tour linking Sintra, Pena, Quinta da Regaleira and Cabo da Roca. Plan it as a day out rather than a quick Lisbon stop."],
        ["Sintra, Pena y Quinta da Regaleira", "Sal de la ciudad en una excursión que conecta Sintra, Pena, Quinta da Regaleira y Cabo da Roca. Reserva el día, no una pausa rápida entre planes en Lisboa."],
        ["Sintra, Pena et Quinta da Regaleira", "Quittez la ville pour une excursion reliant Sintra, Pena, Quinta da Regaleira et Cabo da Roca. Prévoyez une journée plutôt qu’une courte étape lisboète."],
        ["Sintra, Pena und Quinta da Regaleira", "Verlasse die Stadt für eine Tour über Sintra, Pena, Quinta da Regaleira und Cabo da Roca. Plane einen Ausflugstag statt eines kurzen Zwischenstopps."],
        ["Sintra, Pena e Quinta da Regaleira", "Saia da cidade numa excursão que liga Sintra, Pena, Quinta da Regaleira e Cabo da Roca. Reserve um dia de passeio, não uma pausa rápida nos planos de Lisboa."],
      ]],
    ],
  },
  san_francisco: {
    names: ["San Francisco", "San Francisco", "San Francisco", "San Francisco", "São Francisco"],
    intros: ["Alcatraz, the bay, redwoods and a science stop. Four ways to see more of San Francisco and its surroundings.", "Alcatraz, la bahía, secuoyas y ciencia. Cuatro formas de descubrir San Francisco y sus alrededores.", "Alcatraz, la baie, les séquoias et les sciences. Quatre façons d’explorer San Francisco et ses environs.", "Alcatraz, die Bucht, Mammutbäume und Wissenschaft. Vier Wege, San Francisco und seine Umgebung zu entdecken.", "Alcatraz, a baía, sequoias e ciência. Quatro formas de descobrir São Francisco e os arredores."],
    items: [
      ["alcatraz", "admission", [
        ["Alcatraz and a bay cruise", "This combination pairs an Alcatraz visit with a San Francisco Bay cruise. Check the day or night option and how the two parts fit your plans."],
        ["Alcatraz y un crucero por la bahía", "Esta combinación une una visita a Alcatraz con un crucero por la bahía. Comprueba la opción diurna o nocturna y cómo encajan las dos partes en tus planes."],
        ["Alcatraz et une croisière dans la baie", "Cette formule associe une visite d’Alcatraz à une croisière dans la baie. Vérifiez l’option de jour ou de nuit et l’organisation des deux activités."],
        ["Alcatraz und eine Fahrt durch die Bucht", "Diese Kombination verbindet einen Alcatraz-Besuch mit einer Fahrt durch die Bucht. Prüfe Tages- oder Nachtoption und die Planung der beiden Teile."],
        ["Alcatraz e um cruzeiro na baía", "Esta combinação junta uma visita a Alcatraz a um cruzeiro na baía. Confirme a opção diurna ou noturna e como se organizam as duas atividades."],
      ]],
      ["sf-bay", "cruise", [
        ["See San Francisco from the bay", "Step off the city’s hills and onto a sightseeing boat. This bay cruise includes an audio guide for a different perspective on San Francisco."],
        ["Descubre San Francisco desde la bahía", "Cambia las cuestas por un barco panorámico. Este crucero por la bahía incluye audioguía para ver San Francisco desde otra perspectiva."],
        ["San Francisco depuis la baie", "Quittez les collines pour embarquer sur un bateau. Cette croisière dans la baie comprend un audioguide pour découvrir San Francisco autrement."],
        ["San Francisco von der Bucht aus", "Tausche die Hügel gegen ein Ausflugsboot. Diese Fahrt durch die Bucht bietet einen Audioguide und eine andere Perspektive auf San Francisco."],
        ["Veja São Francisco a partir da baía", "Troque as colinas por um barco panorâmico. Este cruzeiro na baía inclui audioguia para descobrir São Francisco de outra perspetiva."],
      ]],
      ["muir-woods", "daytrip", [
        ["Muir Woods and Sausalito", "Trade city blocks for redwoods and a stop in Sausalito on a small-group tour. Leave space in the day to enjoy being outside San Francisco."],
        ["Muir Woods y Sausalito", "Cambia las manzanas de la ciudad por secuoyas y una parada en Sausalito en una excursión en grupo reducido. Reserva tiempo para salir de San Francisco."],
        ["Muir Woods et Sausalito", "Remplacez les rues par les séquoias et une étape à Sausalito lors d’une excursion en petit groupe. Gardez du temps pour sortir de San Francisco."],
        ["Muir Woods und Sausalito", "Tausche Stadtblöcke gegen Mammutbäume und einen Stopp in Sausalito bei einer Kleingruppentour. Nimm dir Zeit für die Umgebung von San Francisco."],
        ["Muir Woods e Sausalito", "Troque as ruas por sequoias e uma paragem em Sausalito numa excursão em grupo pequeno. Reserve tempo para sair de São Francisco."],
      ]],
      ["academy-sciences", "admission", [
        ["California Academy of Sciences", "Make science part of your Golden Gate Park day. This admission ticket offers an indoor change of pace from the city’s streets and waterfront."],
        ["California Academy of Sciences", "Incluye la ciencia en tu día por Golden Gate Park. Esta entrada ofrece una pausa bajo techo entre las calles y el paseo marítimo de la ciudad."],
        ["California Academy of Sciences", "Ajoutez les sciences à votre journée au Golden Gate Park. Ce billet propose une étape à l’intérieur entre les rues et le front de mer."],
        ["California Academy of Sciences", "Mach Wissenschaft zum Teil deines Tages im Golden Gate Park. Dieses Eintrittsticket bietet eine Abwechslung zu Straßen und Uferpromenaden."],
        ["California Academy of Sciences", "Inclua a ciência no seu dia no Golden Gate Park. Este bilhete oferece uma mudança de ritmo entre as ruas e a zona ribeirinha."],
      ]],
    ],
  },
  rome: {
    names: ["Rome", "Roma", "Rome", "Rom", "Roma"],
    intros: ["Ancient Rome, the Vatican and two architectural landmarks. Four popular visits to plan before filling the rest of your day.", "La Roma antigua, el Vaticano y dos hitos arquitectónicos. Cuatro visitas populares para planificar antes de llenar el resto del día.", "La Rome antique, le Vatican et deux monuments architecturaux. Quatre visites populaires à prévoir avant de remplir vos journées.", "Das antike Rom, der Vatikan und zwei Architekturklassiker. Vier beliebte Besuche, die du vor dem Rest des Tages planen kannst.", "A Roma antiga, o Vaticano e dois marcos arquitetónicos. Quatro visitas populares para planear antes de preencher o resto do dia."],
    items: [
      ["colosseum", "guided", [
        ["Colosseum, Forum and Palatine Hill", "Connect three of ancient Rome’s major sites on a three-hour tour. Give the ruins a story rather than fitting them into separate rushed stops."],
        ["Coliseo, Foro y monte Palatino", "Conecta tres grandes lugares de la Roma antigua en una visita de tres horas. Da contexto a las ruinas en vez de visitarlas con prisas por separado."],
        ["Colisée, Forum et mont Palatin", "Reliez trois sites majeurs de la Rome antique lors d’une visite de trois heures. Donnez une histoire aux ruines plutôt que de les parcourir à la hâte."],
        ["Kolosseum, Forum und Palatinhügel", "Verbinde drei große Stätten des antiken Roms bei einer dreistündigen Tour. Gib den Ruinen einen Zusammenhang statt drei gehetzte Zwischenstopps."],
        ["Coliseu, Fórum e monte Palatino", "Ligue três grandes locais da Roma antiga numa visita de três horas. Dê contexto às ruínas em vez de as visitar à pressa, separadamente."],
      ]],
      ["vatican", "museum", [
        ["Vatican Museums and the Sistine Chapel", "Explore the Vatican Museums and Sistine Chapel with an entry ticket. Make room for the collections instead of squeezing the visit between other appointments."],
        ["Museos Vaticanos y Capilla Sixtina", "Descubre los Museos Vaticanos y la Capilla Sixtina con una entrada. Reserva tiempo para las colecciones en lugar de encajar la visita con prisas."],
        ["Musées du Vatican et chapelle Sixtine", "Découvrez les musées du Vatican et la chapelle Sixtine avec un billet d’entrée. Laissez une vraie place aux collections dans votre journée."],
        ["Vatikanische Museen und Sixtinische Kapelle", "Erkunde die Vatikanischen Museen und die Sixtinische Kapelle mit einem Eintrittsticket. Plane Zeit für die Sammlungen statt eines schnellen Zwischenstopps."],
        ["Museus do Vaticano e Capela Sistina", "Explore os Museus do Vaticano e a Capela Sistina com um bilhete de entrada. Reserve tempo para as coleções sem encaixar a visita à pressa."],
      ]],
      ["pantheon", "admission", [
        ["Look up inside the Pantheon", "Step inside the Pantheon and spend time beneath its extraordinary dome. This listing pairs admission with an interactive audio guide."],
        ["Mira hacia arriba en el Panteón", "Entra en el Panteón y dedica tiempo a su extraordinaria cúpula. Esta oferta combina entrada y audioguía interactiva."],
        ["Levez les yeux au Panthéon", "Entrez dans le Panthéon et prenez le temps d’admirer sa coupole. Cette offre associe l’entrée à un audioguide interactif."],
        ["Ein Blick nach oben im Pantheon", "Tritt ins Pantheon und nimm dir Zeit unter seiner außergewöhnlichen Kuppel. Dieses Angebot verbindet Eintritt und interaktiven Audioguide."],
        ["Olhe para cima no Panteão", "Entre no Panteão e dedique tempo à sua extraordinária cúpula. Esta oferta combina entrada e audioguia interativo."],
      ]],
      ["castel-angelo", "admission", [
        ["Castel Sant’Angelo above the Tiber", "Explore a monument that has served as a mausoleum, fortress and papal residence. Leave time for the rooftop terrace and its view across Rome."],
        ["Castel Sant’Angelo sobre el Tíber", "Descubre un monumento que fue mausoleo, fortaleza y residencia papal. Reserva tiempo para la terraza y sus vistas de Roma."],
        ["Le château Saint-Ange au-dessus du Tibre", "Explorez un monument devenu tour à tour mausolée, forteresse et résidence papale. Gardez du temps pour sa terrasse et la vue sur Rome."],
        ["Die Engelsburg über dem Tiber", "Erkunde ein Monument, das Mausoleum, Festung und Papstresidenz war. Nimm dir Zeit für die Dachterrasse mit ihrem Blick über Rom."],
        ["Castel Sant’Angelo sobre o Tibre", "Explore um monumento que foi mausoléu, fortaleza e residência papal. Reserve tempo para o terraço e a vista sobre Roma."],
      ]],
    ],
  },
  athens: {
    names: ["Athens", "Atenas", "Athènes", "Athen", "Atenas"],
    intros: ["The Acropolis, its museum and two journeys beyond the city. Four popular ways into ancient Greece, at different scales.", "La Acrópolis, su museo y dos excursiones fuera de la ciudad. Cuatro formas populares de acercarte a la Grecia antigua.", "L’Acropole, son musée et deux excursions hors de la ville. Quatre approches de la Grèce antique à différentes échelles.", "Die Akropolis, ihr Museum und zwei Ausflüge aus der Stadt. Vier beliebte Zugänge zum antiken Griechenland.", "A Acrópole, o seu museu e duas excursões fora da cidade. Quatro formas populares de descobrir a Grécia antiga."],
    items: [
      ["acropolis", "admission", [
        ["Up to the Acropolis", "Explore Athens’ landmark archaeological site with an admission ticket. This listing offers an optional self-guided audio tour; choose the option that suits your visit."],
        ["Sube a la Acrópolis", "Explora el gran recinto arqueológico de Atenas con una entrada. Esta oferta dispone de audioguía opcional; elige la opción que mejor encaje en tu visita."],
        ["Montez à l’Acropole", "Découvrez le grand site archéologique d’Athènes avec un billet d’entrée. Cette offre propose un parcours audio en option ; choisissez selon votre visite."],
        ["Hinauf zur Akropolis", "Erkunde Athens berühmte Ausgrabungsstätte mit einem Eintrittsticket. Dieses Angebot bietet eine optionale Audiotour; wähle die passende Variante für deinen Besuch."],
        ["Suba à Acrópole", "Explore o grande sítio arqueológico de Atenas com um bilhete de entrada. Esta oferta tem audioguia opcional; escolha a opção que combina com a sua visita."],
      ]],
      ["acropolis-museum", "museum", [
        ["The Acropolis Museum, up close", "Pair the hilltop monuments with a closer look at the objects found around them. This is a separate museum visit, not an Acropolis Hill ticket."],
        ["El Museo de la Acrópolis, de cerca", "Completa los monumentos de la colina con una mirada a los objetos encontrados en sus alrededores. Es una visita al museo, no una entrada a la Acrópolis."],
        ["Le musée de l’Acropole, de près", "Complétez les monuments de la colline par les objets découverts à leurs pieds. Il s’agit du musée, et non d’un billet pour le site de l’Acropole."],
        ["Das Akropolismuseum aus der Nähe", "Ergänze die Monumente auf dem Hügel um die Fundstücke aus ihrer Umgebung. Dies ist ein Museumsbesuch, kein Ticket für den Akropolishügel."],
        ["O Museu da Acrópole, de perto", "Complete os monumentos da colina com os objetos encontrados à sua volta. Esta é uma visita ao museu, não uma entrada para a Acrópole."],
      ]],
      ["poseidon", "daytrip", [
        ["Cape Sounion at sunset", "Head out of Athens for Cape Sounion and the Temple of Poseidon. This sunset tour includes an audio guide and makes the coast part of your day."],
        ["Cabo Sunión al atardecer", "Sal de Atenas hacia el cabo Sunión y el Templo de Poseidón. Esta excursión al atardecer incluye audioguía y añade la costa a tus planes."],
        ["Le cap Sounion au coucher du soleil", "Quittez Athènes pour le cap Sounion et le temple de Poséidon. Cette excursion au coucher du soleil comprend un audioguide et une escapade côtière."],
        ["Kap Sounion bei Sonnenuntergang", "Fahre von Athen zum Kap Sounion und zum Poseidontempel. Diese Sonnenuntergangstour umfasst einen Audioguide und bringt dich an die Küste."],
        ["Cabo Súnio ao pôr do sol", "Saia de Atenas rumo ao cabo Súnio e ao Templo de Poseidon. Esta excursão ao pôr do sol inclui audioguia e acrescenta a costa ao seu dia."],
      ]],
      ["delphi", "daytrip", [
        ["A day out to Delphi", "Leave Athens for the archaeological site at Delphi. Treat it as a dedicated excursion, with time outside the city rather than another stop on a city walk."],
        ["Una excursión a Delfos", "Sal de Atenas para visitar el recinto arqueológico de Delfos. Reserva tiempo para una excursión fuera de la ciudad, no otra parada en un paseo urbano."],
        ["Une excursion à Delphes", "Quittez Athènes pour le site archéologique de Delphes. Prévoyez une véritable excursion hors de la ville plutôt qu’une étape de promenade urbaine."],
        ["Ein Ausflug nach Delphi", "Verlasse Athen für die archäologische Stätte Delphi. Plane einen eigenen Ausflug mit Zeit außerhalb der Stadt statt eines weiteren Stadtspaziergang-Stopps."],
        ["Uma excursão a Delfos", "Saia de Atenas para visitar o sítio arqueológico de Delfos. Reserve tempo para uma excursão fora da cidade, não mais uma paragem num passeio urbano."],
      ]],
    ],
  },
};

const headings = ["Experiences in {city}", "Experiencias en {city}", "Expériences à {city}", "Erlebnisse in {city}", "Experiências em {city}"];
const specificNotes = {
  ...BATCH_FOUR_EXPERIENCE_NOTES,
  ...BATCH_FIVE_EXPERIENCE_NOTES,
  ...USA_BATCH_ONE_NOTES,
  ...USA_BATCH_TWO_NOTES,
  ...USA_BATCH_THREE_NOTES,
  ...SPAIN_EXPERIENCE_NOTES,
  ...UK_EXPERIENCE_NOTES,
  ...CANADA_EXPERIENCE_NOTES,
  ...FRANCE_EXPERIENCE_NOTES,
  ...ITALY_EXPERIENCE_NOTES,
  ...EUROPE_TWO_EXPERIENCE_NOTES,
  ...TOKYO_EXPERIENCE_NOTES,
  "last-supper": ["Use each visitor’s name exactly as on their photo ID. Check arrival instructions before booking.", "Indica el nombre de cada visitante tal como aparece en su documento con foto. Comprueba las instrucciones de llegada.", "Indiquez le nom de chaque visiteur comme sur sa pièce d’identité avec photo. Vérifiez les consignes d’arrivée.", "Gib die Namen aller Besucher genau wie auf ihrem Lichtbildausweis an. Prüfe die Ankunftshinweise.", "Indique o nome de cada visitante tal como no documento de identificação com fotografia. Confirme as instruções de chegada."],
  "castel-angelo": ["Collect the ticket from the host before entry. This listing is not wheelchair accessible.", "Recoge la entrada con el anfitrión antes de acceder. Esta oferta no es accesible en silla de ruedas.", "Récupérez le billet auprès de l’hôte avant l’entrée. Cette offre n’est pas accessible en fauteuil roulant.", "Hole das Ticket vor dem Einlass beim Gastgeber ab. Dieses Angebot ist nicht rollstuhlgerecht.", "Recolha o bilhete junto do anfitrião antes da entrada. Esta oferta não é acessível a cadeiras de rodas."],
  "sf-bay": ["Compare routes if you also book the Alcatraz and bay-cruise combination.", "Compara los recorridos si también reservas la combinación de Alcatraz y crucero por la bahía.", "Comparez les parcours si vous réservez aussi la formule Alcatraz et croisière dans la baie.", "Vergleiche die Routen, falls du auch die Kombination aus Alcatraz und Buchtfahrt buchst.", "Compare os percursos se também reservar a combinação de Alcatraz e cruzeiro na baía."],
};

export function getExpandedCityExperiencesCopy(locale, city) {
  const key = String(city || "").toLowerCase().replaceAll("-", "_");
  if (!Object.hasOwn(cities, key)) return null;
  const data = cities[key];
  const index = Math.max(0, languages.indexOf(locale));
  return {
    title: headings[index].replace("{city}", data.names[index]),
    intro: data.intros[index],
    ...(data.busTitles ? { busTitle: data.busTitles[index] } : {}),
    ...Object.fromEntries(data.items.map(([id, kind, texts]) => [id, {
      title: texts[index][0], description: texts[index][1],
      detail: details[kind][index].replace("{city}", data.names[index]),
      note: (specificNotes[id] || notes[kind])[index],
    }])),
  };
}
