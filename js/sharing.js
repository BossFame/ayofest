/**
 * Ayọ̀Fest — Link Copying & WhatsApp Sharing
 */
(function (global) {
  'use strict';

  async function copyText(text) {
    if (navigator.clipboard && global.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_err) {
        // Fall through to legacy copy method
      }
    }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.left = '-9999px';
    document.body.appendChild(helper);
    helper.select();
    let success = false;
    try {
      success = document.execCommand('copy');
    } catch (_err) {
      success = false;
    }
    document.body.removeChild(helper);
    return success;
  }

  function buildWhatsAppUrl(greetingUrl, editionId) {
    const edition = global.AYOFEST_CONFIG.getEdition(editionId);
    const text = `${edition.whatsappTemplate}\n\n${greetingUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  global.AYOFEST_SHARE = {
    copyText,
    buildWhatsAppUrl
  };
})(window);
