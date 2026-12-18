// 667 — MESURE du parcours « rencontre puis réservation », par la même voie que
// `funnel654.dart` (Firebase + `POST /site-events`), sous `/app/rencontre`.
//
// JAMAIS de message privé, de code de remise, de lieu, de position, de nom ni
// d'identifiant : seulement le nom de l'étape.
import 'package:hopetsit/services/funnel654.dart';

const String kFunnelPathMeet667 = '/app/rencontre';

const String kEvMeetOpen667 = 'app_meet_ouverte';
const String kEvMeetProposed667 = 'app_meet_proposee';
const String kEvMeetMoved667 = 'app_meet_autre_creneau';
const String kEvMeetAccepted667 = 'app_meet_acceptee';
const String kEvMeetDeclined667 = 'app_meet_refusee';
const String kEvMeetCancelled667 = 'app_meet_annulee';
const String kEvMeetHappened667 = 'app_meet_faite';
const String kEvMeetPostponed667 = 'app_meet_reportee';
const String kEvMeetStopped667 = 'app_meet_sans_suite';
const String kEvMeetFollowOpen667 = 'app_meet_relance_ouverte';
const String kEvMeetBook667 = 'app_meet_reserver';
const String kEvDates667 = 'app_dates_changees';
const String kEvPrice667 = 'app_prix_propose';
const String kEvRebook667 = 'app_reserver_a_nouveau';

void track667(String name) => track654(name, path: kFunnelPathMeet667);
