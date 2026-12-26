// Parches para Safari viejos (iPhone con iOS 13–15): agregan lo que falta sin tocar los navegadores nuevos.
(function () {
  if (!Array.prototype.at) {
    Object.defineProperty(Array.prototype, 'at', {
      configurable: true, writable: true,
      value: function (n) { n = Math.trunc(n) || 0; if (n < 0) n += this.length; return this[n]; },
    });
  }
  var conHijos = [Element.prototype, Document.prototype, DocumentFragment.prototype];
  conHijos.forEach(function (p) {
    if (!p.replaceChildren) {
      p.replaceChildren = function () {
        while (this.lastChild) this.removeChild(this.lastChild);
        this.append.apply(this, arguments);
      };
    }
  });
  // <dialog> sin showModal (Safari < 15.4): se abre y cierra con el atributo open
  if (window.HTMLDialogElement === undefined || !HTMLDialogElement.prototype.showModal) {
    var proto = (window.HTMLDialogElement || HTMLElement).prototype;
    if (!proto.showModal) proto.showModal = function () { this.setAttribute('open', ''); this.classList.add('dialogo-viejo'); };
    if (!proto.close) proto.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); };
  }
  // Intl con dateStyle/timeStyle (Safari < 14.1): si falla, usa opciones equivalentes
  var DTF = Intl.DateTimeFormat;
  try { new DTF('es', { dateStyle: 'long', timeStyle: 'short' }).format(new Date()); }
  catch (e) {
    var Parche = function (loc, op) {
      if (op && (op.dateStyle || op.timeStyle)) {
        var o = Object.assign({}, op);
        if (o.dateStyle) { o.day = 'numeric'; o.month = 'long'; o.year = 'numeric'; }
        if (o.timeStyle) { o.hour = '2-digit'; o.minute = '2-digit'; }
        delete o.dateStyle; delete o.timeStyle;
        return new DTF(loc, o);
      }
      return new DTF(loc, op);
    };
    Parche.prototype = DTF.prototype;
    Parche.supportedLocalesOf = DTF.supportedLocalesOf;
    Intl.DateTimeFormat = Parche;
  }
  // Fecha AAAA-MM-DD en una zona horaria, sin depender de cómo cada navegador formatea 'en-CA'
  window.fechaISO = function (d, tz) {
    var p = {};
    new DTF('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return p.year + '-' + p.month + '-' + p.day;
  };
})();
