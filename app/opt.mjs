// Необов'язкові частини гри (mod/<номер>/opt) у застосунках: пакуємо лише те, що ввімкнено для гравців, інакше без мережі будуть старі моделі.
// Увімкнули новинку: перенеси її назву з OFF в ON. Нова назва, якої нема ніде, спиняє збірку.
const ON = /^(phxb3|phxvo|f12map2?|ruky12|chrg|chsh|zbr13|m4k[12]|modk[12])$/;
const OFF = /^(g_\w+|z17\w*|dhd|oms|shch|ruka031|telo031)$/; // ?zbn=1, ?zmb=1, ?mdl=1, ?shch=1, ?h31=1
export function enabledOpt(h) {
  const m = h.match(/window\.__opf=(\{.*?\})<\/script>/);
  if (!m) throw new Error('нема списку необовʼязкових частин (__opf)');
  const all = Object.entries(JSON.parse(m[1]));
  const unknown = all.map(([n]) => n).filter(n => !ON.test(n) && !OFF.test(n));
  if (unknown.length) throw new Error('app/opt.mjs: не сказано, чи ввімкнені частини: ' + unknown.join(', '));
  const on = all.filter(([n]) => ON.test(n)).map(([n, [f]]) => [n, f]);
  if (!on.length) throw new Error('жодної ввімкненої частини');
  return on;
}
