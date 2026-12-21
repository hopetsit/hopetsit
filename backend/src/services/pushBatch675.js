'use strict';
// Une panne de transport ne doit pas annuler les autres groupes.
// Ne jamais rejouer un envoi dont la livraison est incertaine.
async function guardedBatch(send, tokens, ...args) {
  const aggregate = { successCount: 0, failureCount: 0, responses: [] };
  for (let start = 0; start < tokens.length; start += 500) {
    const group = tokens.slice(start, start + 500);
    let response, code = 'no_response';
    try {
      response = await send(group, ...args);
    } catch (error) {
      const raw = error?.code || error?.errorInfo?.code;
      code = typeof raw === 'string' && /^messaging\/[a-z-]{1,60}$/.test(raw)
        ? raw : 'transport_error';
    }
    // Réponse sans détail par appareil mais tout accepté : ce n'est pas un échec.
    const allOk = response?.successCount === group.length;
    for (let i = 0; i < group.length; i++) {
      const item = response?.responses?.[i] ?? (allOk ? { success: true } : { success: false, error: { code } });
      aggregate.responses.push(item);
      if (item.success) aggregate.successCount++;
      else aggregate.failureCount++;
    }
  }
  return aggregate;
}
function expiredToken(code) {
  return code === 'messaging/registration-token-not-registered' ||
    code === 'messaging/invalid-registration-token';
}
module.exports = { guardedBatch, expiredToken };
