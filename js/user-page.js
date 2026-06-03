'use strict';

document.addEventListener('DOMContentLoaded', () => {
  window.HalalMapPage?.bindDeclarativeEvents(document);

  const resendLoginButton = document.querySelector('.resend-unverified-btn');
  if (resendLoginButton) {
    resendLoginButton.addEventListener('click', () => {
      if (typeof window.resendFromLogin === 'function') {
        window.resendFromLogin(resendLoginButton.dataset.email);
      }
    });
  }
});
