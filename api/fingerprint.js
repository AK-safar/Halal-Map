(function() {
  var KEY = '_halal_device_id';
  var id = localStorage.getItem(KEY);
  if (!id) {
    id = 'fp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 12) + '_' + Math.random().toString(36).substr(2, 8);
    localStorage.setItem(KEY, id);
  }

  function isSameOrigin(url) {
    if (typeof url === 'string') return !/^https?:\/\//i.test(url);
    if (typeof url === 'object' && url.url) return isSameOrigin(url.url);
    return false;
  }

  var origFetch = window.fetch;
  window.fetch = function(url, opts) {
    if (isSameOrigin(url)) {
      opts = opts || {};
      opts.headers = opts.headers || {};
      if (typeof opts.headers === 'object' && !(opts.headers instanceof Headers)) {
        opts.headers['X-Device-Fingerprint'] = id;
      }
    }
    return origFetch.call(window, url, opts);
  };

  var origXHR = window.XMLHttpRequest;
  if (origXHR) {
    var open = origXHR.prototype.open;
    origXHR.prototype.open = function(method, url) {
      this._fpUrl = url;
      return open.apply(this, arguments);
    };
    var send = origXHR.prototype.send;
    origXHR.prototype.send = function(body) {
      if (this._fpUrl && isSameOrigin(this._fpUrl)) {
        this.setRequestHeader('X-Device-Fingerprint', id);
      }
      return send.apply(this, arguments);
    };
  }
})();
