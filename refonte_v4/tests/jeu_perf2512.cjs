// BOB 25/12/2026 — données SYNTHÉTIQUES en plus pour la page « Performance & Conversion » (PERF_2512=1).
// 60 personnes fictives (@exemple.test), inscrites sur 120 jours, qui s'arrêtent à des étapes différentes du tunnel.
module.exports = async function jeu(mongoose) {
  const db = mongoose.connection.db; const id = () => new mongoose.Types.ObjectId(); const DAY = 86400000; const now = Date.now();
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const VILLES = [['Paris', 'FR', '75016'], ['Paris', 'FR', '75017'], ['Asnières-sur-Seine', 'FR', '92600'], ['San Francisco', 'US', '94114'], ['Dallas', 'US', '75205']];
  const ins = { owners: [], sitters: [], walkers: [], pets: [], posts: [], applications: [], candidatesview2610: [], messages: [], premeet667: [], bookings: [], activityevents: [], adspend2512: [] };
  const sitters = [];
  for (let i = 0; i < 14; i += 1) {
    const [city, country, postalCode] = VILLES[i % VILLES.length]; const at = new Date(now - Math.floor(rnd() * 120) * DAY); const _id = id();
    const d = { _id, name: `Prestataire ${i}`, email: `perf_p${i}@exemple.test`, verified: rnd() > 0.2, createdAt: at, updatedAt: at, city, country, postalCode, bio: rnd() > 0.4 ? 'Présentation fictive.' : '', avatar: { url: rnd() > 0.3 ? 'https://exemple.test/a.jpg' : '' },
      fcmTokens: rnd() > 0.4 ? ['t'] : [], fcmDevices: rnd() > 0.4 ? [{ token: 't', platform: rnd() > 0.5 ? 'ios' : 'android', appBuild: rnd() > 0.5 ? 675 : 671, at }] : [], lastSeenAt: new Date(+at + rnd() * (now - at)) };
    (i % 3 === 0 ? ins.walkers : ins.sitters).push(d); sitters.push({ _id, walker: i % 3 === 0 });
    ins.activityevents.push({ userId: String(_id), role: 'sitter', at: d.lastSeenAt, platform: 'ios', origin: 'app', appVersion: '23.1.675+675' });
  }
  for (let i = 0; i < 46; i += 1) {
    const [city, country, postalCode] = VILLES[i % VILLES.length]; const age = Math.floor(rnd() * 110) + 1; const t0 = now - age * DAY; const _id = id();
    const reach = rnd(); const step = (p) => reach < p; // plus `reach` est petit, plus la personne va loin
    const app = step(0.7); const o = { _id, name: `Propriétaire ${i}`, email: `perf_o${i}@exemple.test`, verified: step(0.8), emailProvenAt: step(0.8) && i % 2 ? new Date(t0 + 20 * 60000) : null, createdAt: new Date(t0), updatedAt: new Date(t0),
      city, country, postalCode, avatar: { url: step(0.55) ? 'https://exemple.test/o.jpg' : '' }, adLeadAt: i % 5 === 0 ? new Date(t0) : null,
      fcmTokens: app && rnd() > 0.3 ? ['t'] : [], fcmDevices: app ? [{ token: 't', platform: i % 2 ? 'ios' : 'android', appBuild: i % 3 ? 675 : 668, at: new Date(t0 + 3600000) }] : [], lastSeenAt: new Date(t0 + rnd() * age * DAY) };
    ins.owners.push(o);
    const ses = (d, pf) => ins.activityevents.push({ userId: String(_id), role: 'owner', at: new Date(Math.min(now - 60000, t0 + d * DAY)), platform: pf || (app ? (i % 2 ? 'ios' : 'android') : 'web'), origin: app ? 'app' : 'web', appVersion: app ? '23.1.675+675' : '' });
    ses(0.01); if (step(0.6)) ses(1.5); if (step(0.45)) ses(8); if (step(0.3)) ses(16); if (step(0.2)) ses(35); if (step(0.5) && age < 3) ses(age - 0.2);
    if (i % 2 === 0 && age > 1) ins.activityevents.push({ userId: String(_id), role: 'owner', at: new Date(now - rnd() * 20 * 3600000), platform: 'ios', origin: 'app', appVersion: '23.1.675+675' });
    if (!step(0.6)) continue;
    ins.pets.push({ _id: id(), ownerId: _id, petName: 'Rex', createdAt: new Date(t0 + 2 * 3600000) });
    if (!step(0.48)) continue;
    const postId = id(); ins.posts.push({ _id: postId, ownerId: _id, postType: 'request', status: 'open', createdAt: new Date(t0 + 5 * 3600000) });
    const sp = sitters[i % sitters.length]; const prov = sp.walker ? { walkerId: sp._id, sitterId: null } : { sitterId: sp._id, walkerId: null };
    if (!step(0.42)) continue;
    const appId = id(); const bookingId = id();
    ins.applications.push({ _id: appId, ownerId: _id, postId, ...prov, status: 'pending', createdAt: new Date(t0 + 5.2 * 3600000), bookingId: step(0.16) ? bookingId : null });
    if (!step(0.3)) continue;
    ins.candidatesview2610.push({ postId: String(postId), ownerId: String(_id), at: new Date(t0 + 9 * 3600000), origin: 'app', channel: 'app' });
    if (!step(0.24)) continue;
    const conv = id(); ins.messages.push({ _id: id(), conversationId: conv, senderRole: 'owner', senderId: _id, body: 'Bonjour', type: 'text', createdAt: new Date(t0 + 11 * 3600000) });
    if (i % 3 === 0) ins.premeet667.push({ _id: id(), conversationId: conv, ownerId: _id, providerId: sp._id, providerRole: sp.walker ? 'walker' : 'sitter', proposedBy: 'owner', status: 'ACCEPTED', active: true, startAt: new Date(t0 + 30 * 3600000), durationMin: 30, createdAt: new Date(t0 + 12 * 3600000) });
    if (!step(0.16)) continue;
    const paid = step(0.11); const pay = new Date(t0 + 40 * 3600000); const cur = country === 'US' ? 'USD' : 'EUR';
    ins.bookings.push({ _id: bookingId, ownerId: _id, ...prov, status: paid ? 'paid' : 'agreed', paymentStatus: paid ? 'paid' : 'pending', paidAt: paid ? pay : null, airwallexPaymentIntentId: `int_${i}`, createdAt: new Date(t0 + 36 * 3600000),
      confirmationStatus: paid && step(0.08) ? 'confirmed' : 'none', ownerConfirmedAt: paid && step(0.08) ? new Date(+pay + 3 * DAY) : null, pricing: { totalPrice: 120 + i, commission: 20 + i / 6, netPayout: 100, currency: cur } });
    if (paid && step(0.05) && age > 20) ins.bookings.push({ _id: id(), ownerId: _id, ...prov, status: 'paid', paymentStatus: 'paid', paidAt: new Date(+pay + 12 * DAY), createdAt: new Date(+pay + 12 * DAY), pricing: { totalPrice: 90, commission: 15, netPayout: 75, currency: cur } });
  }
  const dayOf = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(now - d * DAY));
  for (let d = 0; d < 40; d += 1) for (const [campaign, country, city, district, base, currency] of [['own_p16', 'FR', 'Paris', '75016', 9, 'EUR'], ['own_p17', 'FR', 'Paris', '75017', 6, 'EUR'], ['own_noe_valley', 'US', 'San Francisco', '94114', 12, 'USD'], ['sit_sf', 'US', 'San Francisco', '', 8, 'USD']]) {
    ins.adspend2512.push({ day: dayOf(d), amount: Math.round((base + rnd() * 4) * 100) / 100, currency, source: 'meta', campaign, country, city, district, platform: d % 2 ? 'ios' : 'android', installs: Math.floor(rnd() * 4), importKey: `meta:${campaign}:${dayOf(d)}`, createdAt: new Date(), updatedAt: new Date() });
  }
  for (const [c, list] of Object.entries(ins)) if (list.length) await db.collection(c).insertMany(list); // eslint-disable-line no-await-in-loop
};
