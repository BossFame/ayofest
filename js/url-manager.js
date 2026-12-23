/**
 * Ayọ̀Fest — URL Fragment Data Manager
 * Handles UTF-8-safe Base64URL encoding/decoding (preserving emojis, punctuation,
 * and Yoruba diacritics like Ayọ̀) with strict validation and graceful errors.
 *
 * NOTE: Base64URL is encoding for database-free link sharing, NOT encryption.
 */
(function (global) {
  'use strict';

  const PARAM_PREFIX = '#g=';

  function toBase64Url(str) {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(str);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }

  function fromBase64Url(encoded) {
    if (!encoded || typeof encoded !== 'string') {
      throw new Error('Missing encoded greeting data.');
    }
    // Only allow valid base64url characters
    if (!/^[A-Za-z0-9\-_]+$/.test(encoded)) {
      throw new Error('Greeting link contains invalid characters.');
    }
    let base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4 !== 0) {
      base64 += '=';
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const decoder = new TextDecoder('utf-8', { fatal: true });
    return decoder.decode(bytes);
  }

  function cleanString(value, maxLen) {
    if (typeof value !== 'string') return '';
    return value.replace(/\r\n/g, '\n').trim().slice(0, maxLen);
  }

  function validatePayload(raw) {
    const cfg = global.AYOFEST_CONFIG;
    if (!raw || typeof raw !== 'object') {
      return { valid: false, error: 'The greeting data could not be read.' };
    }

    const recipient = cleanString(raw.recipient, cfg.limits.recipient);
    const sender = cleanString(raw.sender, cfg.limits.sender);
    const editionId = typeof raw.edition === 'string' && cfg.editions[raw.edition]
      ? raw.edition
      : cfg.activeEdition;
    const edition = cfg.getEdition(editionId);
    const title = cleanString(raw.title, cfg.limits.title) || edition.defaultTitle;
    const message = cleanString(raw.message, cfg.limits.message);

    if (!recipient || !sender || !message) {
      return {
        valid: false,
        error: 'This greeting link is missing required details (recipient, sender, or message).'
      };
    }

    const validCoverIds = edition.covers.map((c) => c.id);
    const design = validCoverIds.includes(raw.design) ? raw.design : edition.covers[0].id;
    const mode = cfg.modes.includes(raw.mode) ? raw.mode : 'door';

    return {
      valid: true,
      data: {
        recipient,
        sender,
        title,
        message,
        design,
        mode,
        edition: editionId
      }
    };
  }

  function encodeGreeting(data) {
    const check = validatePayload(data);
    if (!check.valid) {
      throw new Error(check.error);
    }
    return toBase64Url(JSON.stringify(check.data));
  }

  function buildGreetingUrl(data) {
    const encoded = encodeGreeting(data);
    const baseUrl = global.location.href.split('#')[0];
    return `${baseUrl}${PARAM_PREFIX}${encoded}`;
  }

  function parseCurrentHash() {
    const hash = global.location.hash || '';
    if (!hash.startsWith(PARAM_PREFIX)) {
      return null; // Not a greeting link
    }
    const token = hash.slice(PARAM_PREFIX.length).trim();
    if (!token) {
      return { valid: false, error: 'This greeting link is empty or incomplete.' };
    }
    try {
      const jsonText = fromBase64Url(token);
      const parsed = JSON.parse(jsonText);
      return validatePayload(parsed);
    } catch (_err) {
      return {
        valid: false,
        error: 'This greeting link appears to be broken or truncated. Ask the sender for the complete link.'
      };
    }
  }

  global.AYOFEST_URL = {
    PARAM_PREFIX,
    encodeGreeting,
    buildGreetingUrl,
    parseCurrentHash,
    validatePayload
  };
})(window);
