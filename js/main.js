'use strict';

(function attachPageHelpers(windowObj, documentObj) {
  function callAction(name, arg, event) {
    const fn = windowObj[name];
    if (typeof fn !== 'function') return;
    if (typeof arg !== 'undefined') fn(arg, event);
    else fn(event);
  }

  function bindDeclarativeEvents(root) {
    const scope = root || documentObj;

    scope.querySelectorAll('form[data-submit]').forEach((form) => {
      form.addEventListener('submit', (event) => {
        callAction(form.dataset.submit, undefined, event);
      });
    });

    scope.querySelectorAll('[data-on-change]').forEach((element) => {
      element.addEventListener('change', (event) => {
        callAction(element.dataset.onChange, element.dataset.arg, event);
      });
    });

    scope.querySelectorAll('[data-on-input]').forEach((element) => {
      element.addEventListener('input', (event) => {
        callAction(element.dataset.onInput, element.dataset.arg, event);
      });
    });

    scope.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-action]');
      if (!trigger) return;
      if (trigger.tagName === 'A' || trigger.tagName === 'BUTTON') {
        event.preventDefault();
      }
      callAction(trigger.dataset.action, trigger.dataset.arg, event);
    });
  }

  windowObj.HalalMapPage = {
    bindDeclarativeEvents,
    callAction
  };
})(window, document);
