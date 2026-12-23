/**
 * Creates full-colour, client-side downloads of the greeting card.
 */
(function (global) {
  'use strict';

  const CARD_WIDTH = 1600;
  const CARD_HEIGHT = 2000;
  const PAGE_WIDTH_IN = 4;
  const PAGE_HEIGHT_IN = 5;

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Could not load a greeting image: ${src}`));
      image.src = src;
    });
  }

  function drawContainedImage(ctx, image, x, y, maxWidth, maxHeight) {
    const scale = Math.min(maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    ctx.drawImage(image, x, y, width, height);
    return { width, height };
  }

  function wrapText(ctx, text, maxWidth) {
    const lines = [];
    String(text).split(/\r?\n/).forEach((paragraph) => {
      if (!paragraph) {
        lines.push('');
        return;
      }

      let line = '';
      paragraph.split(/\s+/).forEach((word) => {
        let part = '';
        Array.from(word).forEach((character) => {
          if (part && ctx.measureText(part + character).width > maxWidth) {
            const candidate = line ? `${line} ${part}` : part;
            if (line && ctx.measureText(candidate).width > maxWidth) {
              lines.push(line);
              line = part;
            } else {
              line = candidate;
            }
            part = character;
          } else {
            part += character;
          }
        });

        if (!part) return;
        const candidate = line ? `${line} ${part}` : part;
        if (line && ctx.measureText(candidate).width > maxWidth) {
          lines.push(line);
          line = part;
        } else {
          line = candidate;
        }
      });
      if (line) lines.push(line);
    });
    return lines;
  }

  function drawPatternTrim(ctx, patternImage, y, sourceY) {
    const tile = document.createElement('canvas');
    tile.width = 512;
    tile.height = 64;
    const tileContext = tile.getContext('2d');
    if (!tileContext) throw new Error('Your browser could not prepare the PDF pattern.');
    tileContext.drawImage(
      patternImage,
      0,
      sourceY,
      patternImage.naturalWidth,
      patternImage.naturalHeight / 8,
      0,
      0,
      tile.width,
      tile.height
    );

    const pattern = ctx.createPattern(tile, 'repeat-x');
    if (!pattern) throw new Error('Your browser could not prepare the PDF pattern.');
    ctx.fillStyle = pattern;
    ctx.fillRect(0, y, CARD_WIDTH, 64);
  }

  function createBackPage(greeting, edition, logo, campaignLogo, patternImage) {
    const canvas = document.createElement('canvas');
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not prepare the PDF artwork.');

    ctx.fillStyle = '#F8F5E9';
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    drawPatternTrim(ctx, patternImage, 0, 0);
    drawPatternTrim(ctx, patternImage, CARD_HEIGHT - 64, patternImage.naturalHeight / 4);

    const margin = 120;
    drawContainedImage(ctx, logo, margin, 94, 290, 76);
    const campaignSize = drawContainedImage(
      ctx,
      campaignLogo,
      CARD_WIDTH - margin - 270,
      86,
      270,
      88
    );

    const rowBottom = Math.max(182, 86 + campaignSize.height);
    ctx.strokeStyle = '#D8D2BE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(margin, rowBottom + 34);
    ctx.lineTo(CARD_WIDTH - margin, rowBottom + 34);
    ctx.stroke();

    const contentWidth = CARD_WIDTH - margin * 2;
    let y = rowBottom + 86;
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#666252';
    ctx.font = '600 30px Sora, sans-serif';
    ctx.fillText(`Dear ${greeting.recipient || 'Friend'},`, margin, y);
    y += 86;

    ctx.fillStyle = '#E10600';
    ctx.font = '800 66px Sora, sans-serif';
    const titleLines = wrapText(ctx, greeting.title || edition.defaultTitle, contentWidth);
    titleLines.forEach((line) => {
      ctx.fillText(line, margin, y);
      y += 82;
    });
    y += 28;

    const message = greeting.message || 'Your personal Christmas message will appear right here as you write it.';
    ctx.fillStyle = '#28271F';
    const signoffY = CARD_HEIGHT - 265;
    const messageBottomPadding = 140;
    const availableMessageHeight = signoffY - y - 38 - messageBottomPadding;
    let messageFontSize = Math.min(48, 34 + Math.round(message.length * 0.014));
    let messageLines = [];
    let messageLineHeight = 0;

    for (; messageFontSize >= 26; messageFontSize -= 1) {
      ctx.font = `400 ${messageFontSize}px "Elms Sans", Sora, sans-serif`;
      messageLines = wrapText(ctx, message, contentWidth);
      messageLineHeight = Math.round(messageFontSize * 1.5);
      if (messageLines.length * messageLineHeight <= availableMessageHeight) break;
    }

    if (messageFontSize < 26) {
      throw new Error('This message is too long to fit on one greeting-card page. Please shorten it before downloading.');
    }

    const remainingMessageHeight = availableMessageHeight - messageLines.length * messageLineHeight;
    const extraLineSpacing = messageLines.length > 1
      ? Math.min(messageFontSize * 0.22, remainingMessageHeight / messageLines.length)
      : 0;
    messageLineHeight += extraLineSpacing;

    messageLines.forEach((line) => {
      if (line) ctx.fillText(line, margin, y);
      y += messageLineHeight;
    });

    ctx.strokeStyle = '#D8D2BE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(margin, signoffY - 36);
    ctx.lineTo(CARD_WIDTH - margin, signoffY - 36);
    ctx.stroke();

    ctx.fillStyle = '#777365';
    ctx.font = '400 26px "Elms Sans", Sora, sans-serif';
    ctx.fillText(edition.defaultClosing, margin, signoffY);
    ctx.fillStyle = '#064A2D';
    ctx.font = '700 36px Sora, sans-serif';
    ctx.fillText(greeting.sender || 'Your Name', margin, signoffY + 45);

    return canvas;
  }

  function createFrontPage(coverImage) {
    const canvas = document.createElement('canvas');
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not prepare the cover artwork.');

    ctx.fillStyle = '#F8F5E9';
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    const scale = Math.min(
      CARD_WIDTH / coverImage.naturalWidth,
      CARD_HEIGHT / coverImage.naturalHeight
    );
    const width = coverImage.naturalWidth * scale;
    const height = coverImage.naturalHeight * scale;
    ctx.drawImage(
      coverImage,
      (CARD_WIDTH - width) / 2,
      (CARD_HEIGHT - height) / 2,
      width,
      height
    );
    return canvas;
  }

  async function loadArtwork(greeting) {
    const cfg = global.AYOFEST_CONFIG;
    const edition = cfg.getEdition(greeting.edition);
    const cover = cfg.getCoverById(greeting.design, greeting.edition);
    const [coverImage, logo, campaignLogo, patternImage] = await Promise.all([
      loadImage(cover.src),
      loadImage('assets/logos/ayofest-logo.png'),
      loadImage('assets/logos/joy-has-come.png'),
      loadImage('assets/patterns/ayofest-pattern.png')
    ]);

    return {
      frontPage: createFrontPage(coverImage),
      backPage: createBackPage(greeting, edition, logo, campaignLogo, patternImage)
    };
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
      if (typeof canvas.toBlob !== 'function') {
        reject(new Error('Your browser does not support JPEG downloads.'));
        return;
      }

      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Your browser could not create the JPEG file.'));
        }
      }, type, quality);
    });
  }

  function safeFilePart(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase();
  }

  function saveBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    global.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function download(greeting) {
    const jsPDF = global.jspdf && global.jspdf.jsPDF;
    if (!jsPDF) {
      throw new Error('PDF download is unavailable. Check your internet connection and try again.');
    }

    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const { frontPage, backPage } = await loadArtwork(greeting);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'in',
      format: [PAGE_WIDTH_IN, PAGE_HEIGHT_IN],
      compress: true
    });
    pdf.setProperties({
      title: `Ayọ̀Fest Christmas greeting for ${greeting.recipient || 'you'}`,
      subject: 'Two-sided Ayọ̀Fest Christmas greeting card',
      creator: 'Ayọ̀Fest'
    });
    pdf.addImage(
      frontPage.toDataURL('image/png'),
      'PNG',
      0,
      0,
      PAGE_WIDTH_IN,
      PAGE_HEIGHT_IN
    );
    pdf.addPage([PAGE_WIDTH_IN, PAGE_HEIGHT_IN], 'portrait');
    pdf.addImage(backPage.toDataURL('image/png'), 'PNG', 0, 0, PAGE_WIDTH_IN, PAGE_HEIGHT_IN);

    const recipient = safeFilePart(greeting.recipient) || 'greeting';
    saveBlob(pdf.output('blob'), `Ayofest-${recipient}-christmas-greeting.pdf`);
  }

  async function downloadJpeg(greeting, side) {
    if (side !== 'front' && side !== 'back' && side !== 'both') {
      throw new Error('Choose a card side to download as JPEG.');
    }

    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const { frontPage, backPage } = await loadArtwork(greeting);
    const recipient = safeFilePart(greeting.recipient) || 'greeting';
    const sides = side === 'both' ? ['front', 'back'] : [side];
    const downloads = await Promise.all(sides.map(async (currentSide) => {
      const page = currentSide === 'front' ? frontPage : backPage;
      const blob = await canvasToBlob(page, 'image/jpeg', 1);
      const sideName = currentSide === 'front' ? 'front-cover' : 'message';
      return {
        blob,
        filename: `Ayofest-${recipient}-christmas-${sideName}.jpg`
      };
    }));

    downloads.forEach(({ blob, filename }) => saveBlob(blob, filename));
  }

  global.AYOFEST_PDF = { download, downloadJpeg };
})(window);
