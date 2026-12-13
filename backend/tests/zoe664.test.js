'use strict';
// ZOE 664 — contrôle avant publication : un nouveau message dans une conversation déjà lue puis relancée ne passe pas
// en « lu » tout seul (l'avis garde la date de son PREMIER message : `createdAt` est immuable).
const Notification = require('../src/models/Notification');
const { decide664 } = require('../src/services/notificationAutoRead664');

const C = 'c'.repeat(24);
const ME = 'a'.repeat(24);
const t = (hhmm) => new Date(`2026-12-13T${hhmm}:00.000Z`);
const ctx = (readAt) => ({
  now: t('12:00').getTime(), mine: new Set([ME]), bookings: new Map(), apps: new Map(), appsByPost: new Map(), posts: new Map(),
  friendships: new Map(), invites: new Map(), messages: new Map(), reviewed: new Set(), me: {},
  conversations: new Map([[C, { _id: C, ownerId: ME, ownerLastReadAt: readAt }]]),
});
const bell = (x) => ({ type: 'NEW_MESSAGE', recipientRole: 'owner', data: { conversationId: C, messageId: 'm' }, ...x });

test('`createdAt` d\'un avis ne peut pas être déplacé par une mise à jour', () => {
  expect(Notification.schema.path('createdAt').options.immutable).toBe(true);
});

test('1er message 10:00, lu 10:01, 2e message 10:05 : l\'avis reste non lu', () => {
  expect(decide664(bell({ createdAt: t('10:00'), updatedAt: t('10:05') }), ctx(t('10:01')))).toBeNull();
});

test('conversation lue après le dernier message : l\'avis passe en lu', () => {
  expect(decide664(bell({ createdAt: t('10:00'), updatedAt: t('10:05') }), ctx(t('10:06')))).toBe('conversation_read');
  expect(decide664(bell({ createdAt: t('10:00') }), ctx(t('10:01')))).toBe('conversation_read');
});

test('candidat arrivé APRÈS le choix (pas encore payé) : reste à voir ; arrivé avant : réglé par le choix', () => {
  const P = 'd'.repeat(24); const B = 'e'.repeat(24); const A1 = '1'.repeat(24); const A2 = '2'.repeat(24);
  const chosen = { _id: A1, postId: P, bookingId: B, status: 'accepted', createdAt: t('09:00') };
  const late = (at) => ({ _id: A2, postId: P, status: 'pending', createdAt: t(at) });
  const c = (other) => ({ ...ctx(null), posts: new Map([[P, { _id: P, status: 'open', startDate: t('23:00'), endDate: t('23:59') }]]),
    bookings: new Map([[B, { _id: B, status: 'agreed', paymentStatus: 'pending', createdAt: t('10:00'), startDate: t('23:00'), endDate: t('23:59') }]]),
    apps: new Map([[A1, chosen], [A2, other]]), appsByPost: new Map([[P, [chosen, other]]]) });
  const n = { type: 'application_new', recipientRole: 'owner', data: { postId: P, applicationId: A2 }, createdAt: t('10:30') };
  expect(decide664(n, c(late('10:30')))).toBeNull();
  expect(decide664(n, c(late('09:30')))).toBe('candidate_chosen');
});
