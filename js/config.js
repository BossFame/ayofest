/**
 * Ayọ̀Fest — Edition & Asset Registry
 * Structured to make future editions (Easter, Birthdays, Anniversaries) easy to add.
 */
(function (global) {
  'use strict';

  const AYOFEST_CONFIG = {
    brand: 'Ayọ̀Fest',
    productName: 'A Little Gift of Joy',
    activeEdition: 'christmas-2026',

    editions: {
      'christmas-2026': {
        id: 'christmas-2026',
        label: 'Christmas Edition 2026',
        theme: 'Joy Has Come',
        defaultTitle: 'Merry Christmas!',
        defaultClosing: 'With joy and warmth,',
        doorInvitation: 'Someone has a little surprise for you.',
        whatsappTemplate:
          'I have a little Christmas surprise for you! Open this link and enjoy your gift of joy. Merry Christmas!',
        covers: [
          {
            id: 'front-cover-1',
            name: 'Front Cover 1',
            subtitle: 'Vibrant red',
            src: 'assets/covers/front-cover-1.jpg',
            alt: 'Ayọ̀Fest Front Cover 1 with vibrant red Christmas artwork'
          },
          {
            id: 'front-cover-2',
            name: 'Front Cover 2',
            subtitle: 'Cream',
            src: 'assets/covers/front-cover-2.jpg',
            alt: 'Ayọ̀Fest Front Cover 2 with a cream background and green Christmas tree'
          },
          {
            id: 'front-cover-3',
            name: 'Front Cover 3',
            subtitle: 'Emerald',
            src: 'assets/covers/front-cover-3.jpg',
            alt: 'Ayọ̀Fest Front Cover 3 showing a golden ribbon Christmas tree on Emerald Green'
          }
        ]
      }
    },

    limits: {
      recipient: 60,
      sender: 60,
      title: 80,
      message: 1000
    },

    timing: {
      doorOpenMs: 1150,
      autoFlipMs: 3000
    },

    modes: ['door', 'direct'],

    /**
     * Find a cover entry by ID, falling back to the primary default cover.
     */
    getCoverById(designId, editionId) {
      const edition = this.editions[editionId] || this.editions[this.activeEdition];
      return edition.covers.find((c) => c.id === designId) || edition.covers[0];
    },

    getEdition(editionId) {
      return this.editions[editionId] || this.editions[this.activeEdition];
    }
  };

  global.AYOFEST_CONFIG = AYOFEST_CONFIG;
})(window);
