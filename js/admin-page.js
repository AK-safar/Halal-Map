'use strict';

document.addEventListener('DOMContentLoaded', () => {
  if (typeof lucide !== 'undefined') {
    lucide.createIcons();
  }
  window.updateSubcatFilterAndRender = function updateSubcatFilterAndRender() {
    if (typeof window.updateSubcatFilter === 'function') {
      window.updateSubcatFilter();
    }
    if (typeof window.renderBizTable === 'function') {
      window.renderBizTable();
    }
  };
  window.HalalMapPage?.bindDeclarativeEvents(document);
});
