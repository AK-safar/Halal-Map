'use strict';

(function initializeMapPage() {
  const savedLanguage = localStorage.getItem('halal_lang');
  if (savedLanguage) {
    document.documentElement.lang = savedLanguage;
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (typeof lucide !== 'undefined') {
      lucide.createIcons();
    }

    const langButton = document.getElementById('lang-toggle');
    const langLabel = document.getElementById('lang-label');

    if (langButton && langLabel) {
      const currentLanguage = (document.documentElement.lang || 'de').slice(0, 2);
      langLabel.textContent = currentLanguage === 'de' ? 'EN' : 'DE';
      langButton.addEventListener('click', () => {
        const nextLanguage = currentLanguage === 'de' ? 'en' : 'de';
        localStorage.setItem('halal_lang', nextLanguage);
        window.location.reload();
      });
    }

    window.HalalMapPage?.bindDeclarativeEvents(document);
  });
})();
