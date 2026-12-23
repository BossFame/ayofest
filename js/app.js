/**
 * Ayọ̀Fest — A Little Gift of Joy (Christmas Edition 2026)
 * Main Application Controller (SPA Views, Validation, Live Preview, Routing)
 */
(function (global) {
  'use strict';

  const cfg = global.AYOFEST_CONFIG;
  const activeEdition = cfg.getEdition(cfg.activeEdition);
  const SESSION_STATE_KEY = 'ayofest-session-state';

  const draft = {
    recipient: '',
    sender: '',
    title: activeEdition.defaultTitle,
    message: '',
    design: activeEdition.covers[0].id, // Front Cover 1 – Primary Design by default
    mode: 'door',                       // Surprise Experience by default
    edition: activeEdition.id
  };

  let generatedUrl = '';
  let lastView = 'landing';
  let feedbackTimer = null;
  let previewingCoverInput = null;
  let testGreeting = null;

  const views = {
    landing: document.getElementById('view-landing'),
    creator: document.getElementById('view-creator'),
    preview: document.getElementById('view-preview'),
    share: document.getElementById('view-share'),
    recipient: document.getElementById('view-recipient')
  };

  const siteHeader = document.getElementById('site-header');
  const siteFooter = document.getElementById('site-footer');
  const siteNav = document.getElementById('site-nav');
  const menuToggle = document.getElementById('menu-toggle');

  function clearGreetingHash() {
    const hash = global.location.hash || '';
    if (hash.startsWith(global.AYOFEST_URL.PARAM_PREFIX)) {
      global.history.replaceState(null, '', global.location.href.split('#')[0]);
    }
  }

  function clearSavedSession() {
    global.sessionStorage.removeItem(SESSION_STATE_KEY);
  }

  function persistSessionState() {
    if (lastView === 'landing') {
      clearSavedSession();
      return;
    }

    global.sessionStorage.setItem(SESSION_STATE_KEY, JSON.stringify({
      version: 1,
      view: lastView,
      draft,
      generatedUrl,
      testGreeting
    }));
  }

  function readSavedSession() {
    const savedText = global.sessionStorage.getItem(SESSION_STATE_KEY);
    if (!savedText) return null;

    let saved;
    try {
      saved = JSON.parse(savedText);
    } catch (error) {
      global.console.error('Could not restore the saved Ayọ̀Fest page state.', error);
      clearSavedSession();
      return null;
    }

    if (
      !saved ||
      saved.version !== 1 ||
      !Object.prototype.hasOwnProperty.call(views, saved.view)
    ) {
      global.console.error('The saved Ayọ̀Fest page state is invalid and has been cleared.');
      clearSavedSession();
      return null;
    }
    return saved;
  }

  function boundedString(value, limit, fallback) {
    return typeof value === 'string' ? value.slice(0, limit) : fallback;
  }

  function restoreDraft(savedDraft) {
    if (!savedDraft || typeof savedDraft !== 'object') return;

    draft.recipient = boundedString(savedDraft.recipient, cfg.limits.recipient, '');
    draft.sender = boundedString(savedDraft.sender, cfg.limits.sender, '');
    draft.title = boundedString(savedDraft.title, cfg.limits.title, activeEdition.defaultTitle);
    draft.message = boundedString(savedDraft.message, cfg.limits.message, '');
    draft.edition = cfg.getEdition(savedDraft.edition).id;
    draft.design = cfg.getCoverById(savedDraft.design, draft.edition).id;
    draft.mode = cfg.modes.includes(savedDraft.mode) ? savedDraft.mode : 'door';
  }

  function restoreGreeting(savedGreeting) {
    if (!savedGreeting || typeof savedGreeting !== 'object') return null;
    const edition = cfg.getEdition(savedGreeting.edition);
    const greeting = {
      recipient: boundedString(savedGreeting.recipient, cfg.limits.recipient, '').trim(),
      sender: boundedString(savedGreeting.sender, cfg.limits.sender, '').trim(),
      title: boundedString(savedGreeting.title, cfg.limits.title, '').trim(),
      message: boundedString(savedGreeting.message, cfg.limits.message, '').trim(),
      design: cfg.getCoverById(savedGreeting.design, edition.id).id,
      mode: cfg.modes.includes(savedGreeting.mode) ? savedGreeting.mode : 'door',
      edition: edition.id
    };
    return greeting.recipient && greeting.sender && greeting.title && greeting.message
      ? greeting
      : null;
  }

  /* ------------------------------------------------------------------------
     View Routing
     ------------------------------------------------------------------------ */
  function showView(name, options) {
    const isRecipient = name === 'recipient';
    if (!isRecipient && lastView === 'recipient') {
      testGreeting = null;
      clearGreetingHash();
    }
    if (name === 'landing') testGreeting = null;
    document.body.classList.toggle('is-recipient-view', isRecipient);
    document.body.classList.toggle(
      'has-light-preview-footer',
      name === 'preview' || name === 'share'
    );
    if (!isRecipient) {
      global.AYOFEST_DOOR.clearTimers();
    }

    Object.entries(views).forEach(([key, el]) => {
      if (!el) return;
      const active = key === name;
      el.hidden = !active;
      el.classList.toggle('is-active', active);
    });

    if (siteHeader) siteHeader.hidden = false;
    if (siteFooter) siteFooter.hidden = false;

    closeMobileMenu();

    if (!(options && options.keepScroll)) {
      global.scrollTo({ top: 0, behavior: 'auto' });
    }

    if (name === 'creator') {
      resizeMessageTextarea();
      syncAsidePreview();
    } else if (name === 'preview') {
      renderPreviewView();
    } else if (name === 'share') {
      renderShareView();
    }

    lastView = name;
    persistSessionState();
  }

  function closeMobileMenu() {
    if (siteNav) siteNav.classList.remove('is-open');
    if (menuToggle) {
      menuToggle.setAttribute('aria-expanded', 'false');
      const icon = menuToggle.querySelector('i');
      if (icon) icon.className = 'fa-solid fa-bars';
    }
  }

  function restoreSavedPage(saved) {
    if (!saved || saved.view === 'landing') return false;
    if (saved.view === 'recipient') {
      if (!testGreeting) return false;
      showView('recipient');
      global.AYOFEST_DOOR.start(testGreeting, { isTestPreview: true });
      return true;
    }
    if (saved.view === 'share' && !generatedUrl) return false;
    showView(saved.view);
    return true;
  }

  /* ------------------------------------------------------------------------
     Cover Selector (Built dynamically from AYOFEST_CONFIG)
     ------------------------------------------------------------------------ */
  function openCoverPreview(cover, input) {
    const dialog = document.getElementById('cover-preview-dialog');
    const title = document.getElementById('cover-preview-title');
    const image = document.getElementById('cover-preview-image');

    previewingCoverInput = input;
    title.textContent = cover.name;
    image.src = cover.src;
    image.alt = cover.alt;
    dialog.showModal();
  }

  function buildCoverGrid() {
    const grid = document.getElementById('cover-grid');
    if (!grid) return;

    const fragment = document.createDocumentFragment();
    activeEdition.covers.forEach((cover, index) => {
      const card = document.createElement('div');
      card.className = 'cover-option';
      if (cover.id === draft.design) card.classList.add('is-selected');
      card.dataset.coverId = cover.id;

      const label = document.createElement('label');
      label.className = 'cover-option-label';

      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'design';
      input.value = cover.id;
      input.checked = cover.id === draft.design;
      input.setAttribute('aria-label', cover.name);

      const thumb = document.createElement('div');
      thumb.className = 'cover-thumb';

      const img = document.createElement('img');
      img.src = cover.src;
      img.alt = cover.alt;
      img.loading = index === 0 ? 'eager' : 'lazy';

      const badge = document.createElement('span');
      badge.className = 'cover-check-badge';
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = '<i class="fa-solid fa-check"></i>';

      thumb.appendChild(img);
      thumb.appendChild(badge);

      const previewButton = document.createElement('button');
      previewButton.type = 'button';
      previewButton.className = 'cover-preview-trigger';
      previewButton.setAttribute('aria-label', `Preview ${cover.name}`);
      previewButton.appendChild(thumb);
      previewButton.addEventListener('click', () => openCoverPreview(cover, input));

      const nameEl = document.createElement('span');
      nameEl.className = 'cover-option-name';
      nameEl.textContent = cover.name;

      const subEl = document.createElement('span');
      subEl.className = 'cover-option-sub';
      subEl.textContent = cover.subtitle;

      label.appendChild(input);
      label.appendChild(nameEl);
      label.appendChild(subEl);

      input.addEventListener('change', () => {
        draft.design = cover.id;
        updateCoverSelectionUI();
        syncAsidePreview();
        persistSessionState();
      });

      card.appendChild(previewButton);
      card.appendChild(label);
      fragment.appendChild(card);
    });

    grid.replaceChildren(fragment);
  }

  function updateCoverSelectionUI() {
    document.querySelectorAll('.cover-option').forEach((card) => {
      const selected = card.dataset.coverId === draft.design;
      card.classList.toggle('is-selected', selected);
      const radio = card.querySelector('input');
      if (radio) radio.checked = selected;
    });
  }

  function updateModeSelectionUI() {
    document.querySelectorAll('.mode-option').forEach((card) => {
      const selected = card.dataset.modeCard === draft.mode;
      card.classList.toggle('is-selected', selected);
      const radio = card.querySelector('input');
      if (radio) radio.checked = selected;
    });
  }

  /* ------------------------------------------------------------------------
     Creator Live Aside Preview
     ------------------------------------------------------------------------ */
  function syncAsidePreview() {
    const front = document.getElementById('aside-front');
    const back = document.getElementById('aside-back');
    const meta = document.getElementById('aside-meta-text');
    const cover = cfg.getCoverById(draft.design, draft.edition);

    global.AYOFEST_CARD.renderFrontCover(front, draft.design, draft.edition);
    global.AYOFEST_CARD.renderBackPage(back, draft);

    if (meta) {
      const modeLabel = draft.mode === 'door' ? 'Surprise Experience' : 'Direct Greeting';
      meta.textContent = `${cover.name} • ${modeLabel}`;
    }
  }

  function setAsideSide(side) {
    const flip = document.getElementById('aside-flip-card');
    if (flip) {
      flip.classList.toggle('is-flipped', side === 'back');
    }
    document.querySelectorAll('[data-aside-side]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.asideSide === side);
    });
  }

  /* ------------------------------------------------------------------------
     Form Counters & Validation
     ------------------------------------------------------------------------ */
  function updateCount(id, value) {
    const counter = document.getElementById(`count-${id}`);
    if (counter) {
      counter.textContent = `${value.length}/${cfg.limits[id]}`;
    }
  }

  function resizeMessageTextarea() {
    const textarea = document.getElementById('input-message');
    if (!textarea || !textarea.clientWidth) return;

    textarea.style.height = 'auto';
    const contentHeight = textarea.scrollHeight;
    const maxHeight = Number.parseFloat(global.getComputedStyle(textarea).maxHeight);
    const isScrollable = Number.isFinite(maxHeight) && contentHeight > maxHeight;
    textarea.style.height = `${isScrollable ? maxHeight : contentHeight}px`;
    textarea.classList.add('is-auto-sized');
    textarea.classList.toggle('is-scrollable', isScrollable);
  }

  function setFieldError(id, msg) {
    const input = document.getElementById(`input-${id}`);
    const err = document.getElementById(`error-${id}`);
    if (input) input.classList.toggle('is-invalid', Boolean(msg));
    if (err) err.textContent = msg || '';
  }

  function validateForm() {
    let firstInvalid = null;
    const checks = [
      {
        id: 'recipient',
        label: 'recipient’s name',
        value: draft.recipient.trim()
      },
      {
        id: 'sender',
        label: 'your name',
        value: draft.sender.trim()
      },
      {
        id: 'title',
        label: 'a greeting title',
        value: draft.title.trim()
      },
      {
        id: 'message',
        label: 'a personal message',
        value: draft.message.trim()
      }
    ];

    checks.forEach(({ id, label, value }) => {
      if (!value) {
        setFieldError(id, `Please enter ${label}.`);
        if (!firstInvalid) firstInvalid = document.getElementById(`input-${id}`);
      } else {
        setFieldError(id, '');
      }
    });

    if (firstInvalid) {
      firstInvalid.focus();
      firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------------
     Preview & Share Views
     ------------------------------------------------------------------------ */
  function renderPreviewView() {
    global.AYOFEST_CARD.renderFrontCover(
      document.getElementById('preview-front-slot'),
      draft.design,
      draft.edition
    );
    global.AYOFEST_CARD.renderBackPage(
      document.getElementById('preview-back-slot'),
      draft
    );

  }

  function renderShareView() {
    const urlInput = document.getElementById('generated-url');
    const recName = document.getElementById('share-recipient-name');
    const waBtn = document.getElementById('btn-share-whatsapp');
    const openBtn = document.getElementById('btn-open-greeting');
    const feedback = document.getElementById('copy-feedback');

    if (urlInput) urlInput.value = generatedUrl;
    if (recName) recName.textContent = draft.recipient.trim() || 'your loved one';
    if (waBtn) waBtn.href = global.AYOFEST_SHARE.buildWhatsAppUrl(generatedUrl, draft.edition);
    if (openBtn) openBtn.href = generatedUrl;
    if (feedback) feedback.textContent = '';
  }

  function resetDraft() {
    testGreeting = null;
    draft.recipient = '';
    draft.sender = '';
    draft.title = activeEdition.defaultTitle;
    draft.message = '';
    draft.design = activeEdition.covers[0].id;
    draft.mode = 'door';
    generatedUrl = '';

    ['recipient', 'sender', 'title', 'message'].forEach((id) => {
      const el = document.getElementById(`input-${id}`);
      if (el) el.value = draft[id];
      updateCount(id, draft[id]);
      setFieldError(id, '');
    });
    updateCoverSelectionUI();
    updateModeSelectionUI();
    setAsideSide('front');
    syncAsidePreview();
  }

  /* ------------------------------------------------------------------------
     Hash Check (Recipient Mode)
     ------------------------------------------------------------------------ */
  function checkHashRoute() {
    const hash = global.location.hash || '';
    if (hash.startsWith(global.AYOFEST_URL.PARAM_PREFIX)) {
      testGreeting = null;
      const result = global.AYOFEST_URL.parseCurrentHash();
      showView('recipient');
      if (result && result.valid) {
        global.AYOFEST_DOOR.start(result.data, { isTestPreview: false });
      } else {
        global.AYOFEST_DOOR.showError(result ? result.error : 'Invalid greeting link.');
      }
      return true;
    }
    return false;
  }

  function exitRecipientTo(viewName, options) {
    clearGreetingHash();
    testGreeting = null;
    showView(viewName, options);
  }

  /* ------------------------------------------------------------------------
     Event Wiring
     ------------------------------------------------------------------------ */
  function bindEvents() {
    const coverPreviewDialog = document.getElementById('cover-preview-dialog');
    const coverPreviewClose = document.getElementById('cover-preview-close');
    const coverPreviewChoose = document.getElementById('cover-preview-choose');
    const generatorFeedback = document.getElementById('message-generator-feedback');
    let lastGeneratedMessage = '';
    let lastGeneratedTemplateIndex = -1;

    coverPreviewClose.addEventListener('click', () => coverPreviewDialog.close());
    coverPreviewChoose.addEventListener('click', () => {
      previewingCoverInput.checked = true;
      previewingCoverInput.dispatchEvent(new Event('change', { bubbles: true }));
      coverPreviewDialog.close();
    });
    coverPreviewDialog.addEventListener('click', (event) => {
      if (event.target === coverPreviewDialog) coverPreviewDialog.close();
    });
    coverPreviewDialog.addEventListener('close', () => {
      previewingCoverInput = null;
    });

    global.addEventListener('resize', resizeMessageTextarea);

    // Mobile menu toggle
    if (menuToggle && siteNav) {
      menuToggle.addEventListener('click', () => {
        const isOpen = siteNav.classList.toggle('is-open');
        menuToggle.setAttribute('aria-expanded', String(isOpen));
        const icon = menuToggle.querySelector('i');
        if (icon) icon.className = isOpen ? 'fa-solid fa-xmark' : 'fa-solid fa-bars';
      });
    }

    // Global navigation actions
    document.querySelectorAll('[data-action="start-creator"]').forEach((btn) => {
      btn.addEventListener('click', () => showView('creator'));
    });

    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        if (el.dataset.nav === 'landing') {
          exitRecipientTo('landing');
        } else {
          showView(el.dataset.nav);
        }
      });
    });

    document.querySelectorAll('[data-scroll]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = link.dataset.scroll;
        if (lastView !== 'landing') {
          exitRecipientTo('landing', { keepScroll: true });
        }
        closeMobileMenu();
        requestAnimationFrame(() => {
          const section = document.getElementById(targetId);
          if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    });

    document.querySelectorAll('[data-action="exit-recipient"]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        exitRecipientTo('landing');
      });
    });

    document.querySelectorAll('[data-action="exit-recipient-create"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        resetDraft();
        exitRecipientTo('creator');
      });
    });

    // Live form inputs
    ['recipient', 'sender', 'title', 'message'].forEach((id) => {
      const el = document.getElementById(`input-${id}`);
      if (!el) return;
      el.addEventListener('input', () => {
        if (id === 'message') resizeMessageTextarea();
        draft[id] = el.value;
        updateCount(id, el.value);
        if (el.value.trim()) setFieldError(id, '');
        if (id === 'message' && el.value !== lastGeneratedMessage && generatorFeedback) {
          generatorFeedback.hidden = true;
        }
        syncAsidePreview();
        persistSessionState();
      });
      // Automatically show back page when editing text
      el.addEventListener('focus', () => {
        setAsideSide('back');
      });
    });

    const btnGenerateMessage = document.getElementById('btn-generate-message');
    const messageInput = document.getElementById('input-message');
    if (btnGenerateMessage && messageInput) {
      btnGenerateMessage.addEventListener('click', () => {
        const currentMessage = messageInput.value.trim();
        if (
          currentMessage &&
          messageInput.value !== lastGeneratedMessage &&
          !global.confirm('Replace your current personal message with a generated suggestion?')
        ) {
          return;
        }

        const recipient = document.getElementById('input-recipient').value.trim() || 'my friend';
        const suggestions = [
          (name) => `Christmas feels a little warmer with you in my life, ${name}. From the familiar December rush to the jollof, music, and long family gist around the table, I hope your season is full of the little things that feel like home. Thank you for showing up, making me laugh, and being someone I can count on. I’m wishing you proper rest, good health, peace of mind, answered prayers, and plenty of good news in the New Year. You deserve all the joy coming your way. Merry Christmas!`,
          (name) => `I know this year has had its busy days, ${name}, so I hope Christmas gives you a chance to slow down, eat well, catch up with your people, and enjoy good music and proper gist. I’m grateful for your kindness and for the way you make even ordinary moments better. May your home be warm, your heart be at ease, and the New Year bring good health, steady progress, open doors, and the kind of good news that makes the whole family shout “Amen!” I’m cheering you on, always. Merry Christmas!`,
          (name) => `I was thinking of the people who made this year better, ${name}, and you came to mind straight away. Thank you for every check-in, every laugh, and every time you made things feel lighter. I hope you enjoy the Christmas food, spend unhurried time with the people you love, and get a proper break from the December rush. May God keep you, give you peace, and bless the New Year with good health, answered prayers, fresh opportunities, and more moments for us to celebrate together. You are loved and appreciated, more than you know. Merry Christmas!`
        ];
        let templateIndex = Math.floor(Math.random() * suggestions.length);
        if (templateIndex === lastGeneratedTemplateIndex) {
          templateIndex = (templateIndex + 1) % suggestions.length;
        }

        const generatedMessage = suggestions[templateIndex](recipient);
        lastGeneratedTemplateIndex = templateIndex;
        lastGeneratedMessage = generatedMessage;
        messageInput.value = generatedMessage;
        messageInput.dispatchEvent(new Event('input', { bubbles: true }));
        messageInput.focus();

        if (generatorFeedback) {
          generatorFeedback.textContent = 'Your personal Christmas draft is ready. Add any details that make it sound like you.';
          generatorFeedback.hidden = false;
        }
      });
    }

    // Delivery mode radios
    document.querySelectorAll('input[name="deliveryMode"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        draft.mode = radio.value;
        updateModeSelectionUI();
        syncAsidePreview();
        persistSessionState();
      });
    });

    // Aside flip toggle
    document.querySelectorAll('[data-aside-side]').forEach((btn) => {
      btn.addEventListener('click', () => setAsideSide(btn.dataset.asideSide));
    });

    // Form submit -> Preview
    const form = document.getElementById('greeting-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!validateForm()) return;
        showView('preview');
      });
    }

    // Preview: Test interactive experience
    const btnTest = document.getElementById('btn-test-experience');
    if (btnTest) {
      btnTest.addEventListener('click', () => {
        const cleanData = {
          recipient: draft.recipient.trim(),
          sender: draft.sender.trim(),
          title: draft.title.trim(),
          message: draft.message.trim(),
          design: draft.design,
          mode: draft.mode,
          edition: draft.edition
        };
        testGreeting = cleanData;
        showView('recipient');
        global.AYOFEST_DOOR.start(cleanData, { isTestPreview: true });
      });
    }

    const btnExitTest = document.getElementById('btn-exit-test');
    if (btnExitTest) {
      btnExitTest.addEventListener('click', () => {
        testGreeting = null;
        showView('preview');
      });
    }

    // Preview: Generate unique link -> Share view
    const btnGenerate = document.getElementById('btn-generate-link');
    if (btnGenerate) {
      btnGenerate.addEventListener('click', () => {
        try {
          generatedUrl = global.AYOFEST_URL.buildGreetingUrl({
            recipient: draft.recipient.trim(),
            sender: draft.sender.trim(),
            title: draft.title.trim(),
            message: draft.message.trim(),
            design: draft.design,
            mode: draft.mode,
            edition: draft.edition
          });
          showView('share');
        } catch (err) {
          alert(err.message || 'Could not generate greeting link. Please check your details.');
        }
      });
    }

    // Share: Download a full-colour PDF of both card sides
    const btnDownloadPdf = document.getElementById('btn-download-pdf');
    if (btnDownloadPdf) {
      btnDownloadPdf.addEventListener('click', async () => {
        const label = btnDownloadPdf.querySelector('span');
        const originalLabel = label ? label.textContent : '';
        btnDownloadPdf.disabled = true;
        if (label) label.textContent = 'Preparing PDF…';

        try {
          await global.AYOFEST_PDF.download(draft);
          const feedback = document.getElementById('copy-feedback');
          if (feedback) feedback.textContent = 'Your full-colour PDF download has started.';
        } catch (error) {
          const feedback = document.getElementById('copy-feedback');
          if (feedback) {
            feedback.textContent = error.message || 'Could not create the PDF. Please try again.';
          }
        } finally {
          btnDownloadPdf.disabled = false;
          if (label) label.textContent = originalLabel;
        }
      });
    }

    // Share: Copy Link button
    const btnCopy = document.getElementById('btn-copy-link');
    const feedback = document.getElementById('copy-feedback');
    if (btnCopy) {
      btnCopy.addEventListener('click', async () => {
        if (!generatedUrl) return;
        const ok = await global.AYOFEST_SHARE.copyText(generatedUrl);
        if (feedback) {
          feedback.textContent = ok
            ? 'Greeting link copied! Ready to send.'
            : 'Please select and copy the link manually.';
        }
        const label = btnCopy.querySelector('span');
        const icon = btnCopy.querySelector('i');
        if (ok && label && icon) {
          label.textContent = 'Copied!';
          icon.className = 'fa-solid fa-check';
          clearTimeout(feedbackTimer);
          feedbackTimer = setTimeout(() => {
            label.textContent = 'Copy Link';
            icon.className = 'fa-regular fa-copy';
          }, 2200);
        }
      });
    }

    // Share: Create another greeting
    const btnAnother = document.getElementById('btn-create-another');
    if (btnAnother) {
      btnAnother.addEventListener('click', () => {
        resetDraft();
        showView('creator');
      });
    }

    // Browser hash change (allows opening another #g=... link in same tab)
    global.addEventListener('hashchange', () => {
      if (!checkHashRoute() && lastView === 'recipient') {
        showView('landing');
      }
    });

    // Recipient door controls
    global.AYOFEST_DOOR.bindEvents();
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */
  function init() {
    const savedState = readSavedSession();
    if (savedState) {
      restoreDraft(savedState.draft);
      generatedUrl = boundedString(savedState.generatedUrl, 100000, '');
      testGreeting = savedState.view === 'recipient'
        ? restoreGreeting(savedState.testGreeting)
        : null;
    }

    buildCoverGrid();
    ['recipient', 'sender', 'title', 'message'].forEach((id) => {
      const input = document.getElementById(`input-${id}`);
      if (input) input.value = draft[id];
      updateCount(id, draft[id]);
    });
    updateCoverSelectionUI();
    updateModeSelectionUI();
    syncAsidePreview();
    bindEvents();

    if (!checkHashRoute() && !restoreSavedPage(savedState)) {
      showView('landing');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
