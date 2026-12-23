/**
 * Ayọ̀Fest — Recipient Door Opening & Automatic 3D Card-Flip Controller
 * Respects prefers-reduced-motion and supports instant Skip / View message.
 */
(function (global) {
  'use strict';

  const state = {
    doorTimer: null,
    flipTimer: null,
    isFlipped: false,
    isOpening: false,
    activeGreeting: null,
    isTestPreview: false
  };

  function prefersReducedMotion() {
    return global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function clearTimers() {
    if (state.doorTimer) {
      clearTimeout(state.doorTimer);
      state.doorTimer = null;
    }
    if (state.flipTimer) {
      clearTimeout(state.flipTimer);
      state.flipTimer = null;
    }
  }

  function els() {
    return {
      stageDoor: document.getElementById('stage-door'),
      stageCard: document.getElementById('stage-card'),
      stageError: document.getElementById('stage-error'),
      stageActions: document.getElementById('recipient-stage-actions'),
      doorScene: document.getElementById('door-scene'),
      doorInvitation: document.getElementById('door-invitation'),
      doorInteriorText: document.getElementById('door-interior-text'),
      doorTrigger: document.getElementById('door-trigger'),
      btnSkipDoor: document.getElementById('btn-skip-door'),
      captionName: document.getElementById('recipient-caption-name'),
      flipCard: document.getElementById('recipient-flip-card'),
      frontSlot: document.getElementById('recipient-front-slot'),
      backSlot: document.getElementById('recipient-back-slot'),
      barWrap: document.getElementById('autoflip-bar-wrap'),
      bar: document.getElementById('autoflip-bar'),
      btnViewMsg: document.getElementById('btn-view-message'),
      btnReplay: document.getElementById('btn-replay-surprise'),
      btnExitTest: document.getElementById('btn-exit-test')
    };
  }

  function setProgressRunning(running, durationMs) {
    const { barWrap, bar } = els();
    if (!barWrap || !bar) return;
    barWrap.classList.remove('is-running');
    if (running) {
      barWrap.style.setProperty('--autoflip-ms', `${durationMs}ms`);
      // Force reflow so restarting the countdown always animates cleanly
      void bar.offsetWidth;
      barWrap.classList.add('is-running');
    }
  }

  function setFlipped(flipped) {
    const { flipCard, btnViewMsg, btnReplay } = els();
    state.isFlipped = flipped;
    if (flipCard) {
      flipCard.classList.toggle('is-flipped', flipped);
      flipCard.setAttribute('aria-pressed', String(flipped));
    }
    setProgressRunning(false, 0);
    if (btnViewMsg) {
      btnViewMsg.hidden = false;
      const label = btnViewMsg.querySelector('span');
      if (label) label.textContent = flipped ? 'See front cover' : 'Read message';
    }
    if (btnReplay) btnReplay.hidden = false;
  }

  function revealCardStage() {
    clearTimers();
    const ui = els();
    const cfg = global.AYOFEST_CONFIG;
    const greeting = state.activeGreeting;
    if (!greeting) return;

    state.isOpening = false;
    ui.stageDoor.hidden = true;
    ui.stageError.hidden = true;
    ui.stageCard.hidden = false;
    ui.stageActions.hidden = false;

    global.AYOFEST_CARD.renderFrontCover(ui.frontSlot, greeting.design, greeting.edition);
    global.AYOFEST_CARD.renderBackPage(ui.backSlot, greeting);
    ui.captionName.textContent = greeting.recipient;

    // Reset flip state
    state.isFlipped = false;
    ui.flipCard.classList.remove('is-flipped');
    ui.flipCard.setAttribute('aria-pressed', 'false');

    ui.btnViewMsg.hidden = false;
    ui.btnViewMsg.querySelector('span').textContent = 'Read message';
    ui.btnReplay.hidden = false;

    const autoMs = prefersReducedMotion() ? 2200 : cfg.timing.autoFlipMs;
    if (!prefersReducedMotion()) {
      setProgressRunning(true, autoMs);
    }

    state.flipTimer = setTimeout(() => {
      setFlipped(true);
    }, autoMs);
  }

  function openDoor() {
    if (state.isOpening) return;
    state.isOpening = true;
    clearTimers();

    const ui = els();
    const cfg = global.AYOFEST_CONFIG;

    ui.doorScene.classList.add('is-open');
    ui.doorTrigger.disabled = true;

    const waitMs = prefersReducedMotion() ? 180 : cfg.timing.doorOpenMs;
    state.doorTimer = setTimeout(() => {
      state.isOpening = false;
      revealCardStage();
    }, waitMs);
  }

  function start(greeting, options) {
    clearTimers();
    const ui = els();
    const edition = global.AYOFEST_CONFIG.getEdition(greeting.edition);

    state.activeGreeting = greeting;
    state.isOpening = false;
    state.isFlipped = false;
    state.isTestPreview = Boolean(options && options.isTestPreview);

    ui.stageError.hidden = true;
    ui.stageActions.hidden = true;
    ui.btnReplay.hidden = false;
    ui.btnExitTest.hidden = !state.isTestPreview;
    const downloadFeedback = document.getElementById('jpeg-download-feedback');
    const downloadToggle = document.getElementById('btn-download-jpeg');
    const downloadOptions = document.getElementById('jpeg-download-options');
    if (downloadFeedback) {
      downloadFeedback.hidden = true;
      downloadFeedback.textContent = '';
      downloadFeedback.classList.remove('is-error');
    }
    if (downloadOptions) downloadOptions.hidden = true;
    if (downloadToggle) {
      downloadToggle.setAttribute('aria-expanded', 'false');
      downloadToggle.setAttribute('aria-busy', 'false');
    }
    ui.doorInvitation.textContent = edition.doorInvitation;
    ui.doorInteriorText.textContent = `For ${greeting.recipient}`;

    if (greeting.mode === 'direct') {
      revealCardStage();
    } else {
      ui.stageCard.hidden = true;
      ui.stageDoor.hidden = false;
      ui.doorScene.classList.remove('is-open');
      ui.doorTrigger.disabled = false;
      setProgressRunning(false, 0);
    }
  }

  function showError(message) {
    clearTimers();
    const ui = els();
    ui.stageDoor.hidden = true;
    ui.stageCard.hidden = true;
    ui.stageError.hidden = false;
    ui.stageActions.hidden = true;
    const detail = document.getElementById('error-detail');
    if (detail && message) {
      detail.textContent = message;
    }
  }

  function bindEvents() {
    const doorTrigger = document.getElementById('door-trigger');
    const btnSkipDoor = document.getElementById('btn-skip-door');
    const btnViewMsg = document.getElementById('btn-view-message');
    const btnReplay = document.getElementById('btn-replay-surprise');
    const flipCard = document.getElementById('recipient-flip-card');
    const downloadDropdown = document.getElementById('recipient-download-dropdown');
    const downloadToggle = document.getElementById('btn-download-jpeg');
    const downloadOptions = document.getElementById('jpeg-download-options');
    const downloadFeedback = document.getElementById('jpeg-download-feedback');
    const jpegOptionButtons = Array.from(
      document.querySelectorAll('[data-jpeg-choice]')
    );
    let jpegDownloadInProgress = false;

    function toggleCard() {
      clearTimers();
      setFlipped(!state.isFlipped);
    }

    function setJpegOptionsOpen(open) {
      if (!downloadToggle || !downloadOptions) return;
      downloadToggle.setAttribute('aria-expanded', String(open));
      downloadOptions.hidden = !open;
    }

    async function downloadJpeg(choice) {
      if (!state.activeGreeting || !downloadToggle || jpegDownloadInProgress) return;

      jpegDownloadInProgress = true;
      const greeting = state.activeGreeting;
      const label = downloadToggle.querySelector('span');
      const originalLabel = label ? label.textContent : '';
      jpegOptionButtons.forEach((button) => {
        button.disabled = true;
      });
      downloadToggle.setAttribute('aria-busy', 'true');
      if (label) label.textContent = 'Preparing JPEG…';
      if (downloadFeedback) {
        downloadFeedback.hidden = true;
        downloadFeedback.textContent = '';
        downloadFeedback.classList.remove('is-error');
      }

      try {
        await global.AYOFEST_PDF.downloadJpeg(greeting, choice);
        if (downloadFeedback) {
          downloadFeedback.textContent = choice === 'both'
            ? 'Both JPEG downloads have started.'
            : `${choice === 'front' ? 'Cover' : 'Message'} JPEG download has started.`;
          downloadFeedback.hidden = false;
        }
      } catch (error) {
        if (downloadFeedback) {
          downloadFeedback.textContent = error.message || 'Could not create the JPEG. Please try again.';
          downloadFeedback.classList.add('is-error');
          downloadFeedback.hidden = false;
        }
      } finally {
        jpegDownloadInProgress = false;
        jpegOptionButtons.forEach((button) => {
          button.disabled = false;
        });
        downloadToggle.setAttribute('aria-busy', 'false');
        if (label) label.textContent = originalLabel;
      }
    }

    if (doorTrigger) doorTrigger.addEventListener('click', openDoor);
    if (btnSkipDoor) btnSkipDoor.addEventListener('click', revealCardStage);
    if (btnViewMsg) btnViewMsg.addEventListener('click', toggleCard);
    if (flipCard) {
      flipCard.addEventListener('click', toggleCard);
      flipCard.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          toggleCard();
        }
      });
    }
    if (btnReplay) btnReplay.addEventListener('click', () => {
      if (state.activeGreeting) {
        start(state.activeGreeting, { isTestPreview: state.isTestPreview });
      }
    });
    if (downloadToggle && downloadOptions) {
      downloadToggle.addEventListener('click', () => {
        if (!jpegDownloadInProgress) {
          setJpegOptionsOpen(downloadOptions.hidden);
        }
      });
      jpegOptionButtons.forEach((button) => {
        button.addEventListener('click', () => {
          const choice = button.dataset.jpegChoice;
          downloadToggle.focus();
          setJpegOptionsOpen(false);
          downloadJpeg(choice);
        });
      });
      document.addEventListener('click', (event) => {
        if (downloadDropdown && !downloadDropdown.contains(event.target)) {
          setJpegOptionsOpen(false);
        }
      });
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !downloadOptions.hidden) {
          setJpegOptionsOpen(false);
          downloadToggle.focus();
        }
      });
    }
  }

  global.AYOFEST_DOOR = {
    start,
    showError,
    clearTimers,
    bindEvents
  };
})(window);
