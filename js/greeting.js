/**
 * Ayọ̀Fest — Shared Greeting Card Renderer
 * Builds the Front Cover and the SINGLE shared Personalised Back Page.
 *
 * SECURITY: All user-submitted text is inserted via .textContent only.
 * BRAND RULE: Pixel Maven Creatives MUST NEVER appear on the greeting card.
 */
(function (global) {
  'use strict';

  function renderFrontCover(container, designId, editionId) {
    if (!container) return;
    const cover = global.AYOFEST_CONFIG.getCoverById(designId, editionId);

    const wrapper = document.createElement('div');
    wrapper.className = 'card-front-artwork';

    const img = document.createElement('img');
    img.src = cover.src;
    img.alt = cover.alt;
    img.loading = 'eager';
    img.draggable = false;

    wrapper.appendChild(img);
    container.replaceChildren(wrapper);
  }

  function renderBackPage(container, data) {
    if (!container) return;
    const cfg = global.AYOFEST_CONFIG;
    const edition = cfg.getEdition(data.edition);

    const card = document.createElement('article');
    card.className = 'card-back-letter';
    card.setAttribute('aria-label', 'Personalised Christmas greeting message');

    // Top Ayọ̀Fest pattern trim
    const topTrim = document.createElement('div');
    topTrim.className = 'card-back-trim';
    topTrim.setAttribute('aria-hidden', 'true');
    card.appendChild(topTrim);

    // Letter content body
    const body = document.createElement('div');
    body.className = 'card-back-body';

    // Top identity line (Ayọ̀Fest logo + campaign logo)
    const topRow = document.createElement('div');
    topRow.className = 'card-back-top';

    const logo = document.createElement('img');
    logo.src = 'assets/logos/ayofest-logo.png';
    logo.alt = 'Ayọ̀Fest';
    logo.className = 'card-back-logo';

    const campaignLogo = document.createElement('img');
    campaignLogo.src = 'assets/logos/joy-has-come.png';
    campaignLogo.alt = 'Joy Has Come';
    campaignLogo.className = 'card-back-campaign-logo';

    topRow.appendChild(logo);
    topRow.appendChild(campaignLogo);
    body.appendChild(topRow);

    // Recipient salutation
    const salutation = document.createElement('p');
    salutation.className = 'card-back-salutation';
    salutation.textContent = data.recipient ? `Dear ${data.recipient},` : 'Dear Friend,';
    body.appendChild(salutation);

    // Greeting title
    const title = document.createElement('h2');
    title.className = 'card-back-title';
    title.textContent = data.title || edition.defaultTitle;
    body.appendChild(title);

    // Scrollable personal message container for long messages
    const msgWrap = document.createElement('div');
    msgWrap.className = 'card-back-message-scroll';

    const msg = document.createElement('p');
    msg.className = 'card-back-message';
    msg.textContent =
      data.message || 'Your personal Christmas message will appear right here as you write it.';
    msgWrap.appendChild(msg);
    body.appendChild(msgWrap);

    // Natural sender sign-off
    const signoff = document.createElement('footer');
    signoff.className = 'card-back-signoff';

    const closing = document.createElement('span');
    closing.className = 'card-back-closing';
    closing.textContent = edition.defaultClosing;

    const sender = document.createElement('strong');
    sender.className = 'card-back-sender';
    sender.textContent = data.sender || 'Your Name';

    signoff.appendChild(closing);
    signoff.appendChild(sender);
    body.appendChild(signoff);

    card.appendChild(body);

    // Bottom Ayọ̀Fest pattern trim
    const bottomTrim = document.createElement('div');
    bottomTrim.className = 'card-back-trim card-back-trim--bottom';
    bottomTrim.setAttribute('aria-hidden', 'true');
    card.appendChild(bottomTrim);

    container.replaceChildren(card);
  }

  global.AYOFEST_CARD = {
    renderFrontCover,
    renderBackPage
  };
})(window);
