const lightbox = document.querySelector('#photo-lightbox');
const photoLinks = [...document.querySelectorAll('[data-lightbox]')];

// Keep the image links working even when JavaScript or <dialog> is unavailable.
if (lightbox && typeof lightbox.showModal === 'function') {
  const photo = lightbox.querySelector('img');
  const caption = lightbox.querySelector('figcaption');
  const status = lightbox.querySelector('[data-photo-status]');
  const closeButton = lightbox.querySelector('[data-close]');
  let currentIndex = 0;
  let opener;
  let previousOverflow;

  function showPhoto(index) {
    currentIndex = (index + photoLinks.length) % photoLinks.length;
    const link = photoLinks[currentIndex];
    const thumbnail = link.querySelector('img');
    photo.src = link.href;
    photo.alt = thumbnail.alt;
    caption.textContent = link.dataset.caption || thumbnail.alt;
    status.textContent = `${currentIndex + 1} / ${photoLinks.length}`;
  }

  photoLinks.forEach((link, index) => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      showPhoto(index);
      previousOverflow = document.body.style.overflow;
      lightbox.showModal();
      document.body.style.overflow = 'hidden';
      closeButton.focus();
    });
  });

  closeButton.addEventListener('click', () => lightbox.close());
  lightbox.querySelector('[data-prev]').addEventListener('click', () => showPhoto(currentIndex - 1));
  lightbox.querySelector('[data-next]').addEventListener('click', () => showPhoto(currentIndex + 1));
  lightbox.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') {
      const buttons = [...lightbox.querySelectorAll('button')];
      const focusedIndex = buttons.indexOf(document.activeElement);
      const step = event.shiftKey ? -1 : 1;
      event.preventDefault();
      // WebKit on macOS may skip buttons in its default Tab order.
      buttons[(focusedIndex + step + buttons.length) % buttons.length].focus();
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showPhoto(currentIndex + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  lightbox.addEventListener('click', (event) => {
    if (event.target !== lightbox) return;
    const bounds = lightbox.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
      lightbox.close();
    }
  });
  lightbox.addEventListener('close', () => {
    document.body.style.overflow = previousOverflow;
    photo.removeAttribute('src');
    opener?.focus({ preventScroll: true });
  });
}

const clock = document.querySelector('.clock');
const taipei = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Taipei', timeStyle: 'medium' });
function tick() {
  clock.querySelector('time').textContent = taipei.format(new Date());
}
tick();
clock.hidden = false;
setInterval(tick, 1000);

function setupPlayer() {
  const player = document.querySelector('.player');
  const songs = [...player.querySelectorAll('[data-song]')];
  const audio = player.querySelector('audio');
  const track = player.querySelector('.track');
  const elapsed = player.querySelector('.elapsed');
  const seek = player.querySelector('.seek');
  const play = player.querySelector('.play');
  const mute = player.querySelector('.mute');
  const volume = player.querySelector('.volume');
  let index = 0;
  const pad = value => String(Math.floor(value)).padStart(2, '0');
  const time = seconds => pad(seconds / 60) + ':' + pad(seconds % 60);

  // Decorative equalizer with stepped bars like the original desktop skins.
  for (let i = 0; i < 24; i++) {
    const bar = document.createElement('i');
    const inset = 50 + 28 * Math.cos(i * .7) + 12 * Math.sin(i * 2);
    bar.style.setProperty('--inset', inset + '%');
    bar.style.setProperty('--peak', 95 - inset + '%');
    bar.style.setProperty('--speed', (340 + 120 * Math.cos(i)) + 'ms');
    player.querySelector('.spectrum').append(bar);
  }
  function progress() {
    const duration = audio.duration || 0;
    elapsed.textContent = time(audio.currentTime);
    seek.value = duration ? audio.currentTime / duration * 100 : 0;
    seek.style.setProperty('--value', seek.value + '%');
    seek.setAttribute('aria-valuetext', time(audio.currentTime) + ' / ' + time(duration));
  }
  function syncPlayback() {
    const playing = !audio.paused;
    player.classList.toggle('playing', playing);
    play.setAttribute('aria-label', playing ? '暫停' : '播放');
    play.querySelector('path').setAttribute('d', playing ? 'M2 0h4v14H2zM10 0h4v14h-4z' : 'M3 0v14l12-7z');
  }
  function start() {
    track.textContent = songs[index].textContent;
    audio.play().catch(error => {
      if (error.name !== 'AbortError') track.textContent = '無法播放，請重試';
    });
  }
  function selectSong(next) {
    songs[index].removeAttribute('aria-current');
    index = (next + songs.length) % songs.length;
    songs[index].setAttribute('aria-current', 'true');
    audio.src = songs[index].href;
    start();
  }
  songs.forEach((song, position) => {
    song.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      selectSong(position);
    });
  });
  function syncVolume() {
    const silent = audio.muted || audio.volume === 0;
    mute.setAttribute('aria-pressed', String(silent));
    volume.value = audio.volume * 100;
    volume.style.setProperty('--value', volume.value + '%');
  }
  audio.volume = .5;
  syncVolume();
  progress();
  audio.addEventListener('timeupdate', progress);
  audio.addEventListener('loadedmetadata', progress);
  audio.addEventListener('play', syncPlayback);
  audio.addEventListener('pause', syncPlayback);
  audio.addEventListener('ended', () => selectSong(index + 1));
  audio.addEventListener('volumechange', syncVolume);
  play.addEventListener('click', () => audio.paused ? start() : audio.pause());
  player.querySelector('.prev').addEventListener('click', () => selectSong(index - 1));
  player.querySelector('.next').addEventListener('click', () => selectSong(index + 1));
  seek.addEventListener('input', () => {
    if (audio.duration) audio.currentTime = audio.duration * seek.value / 100;
    progress();
  });
  volume.addEventListener('input', () => {
    audio.volume = volume.value / 100;
    audio.muted = false;
    syncVolume();
  });
  mute.addEventListener('click', () => {
    if (!audio.volume) {
      audio.volume = .5;
      audio.muted = false;
    } else {
      audio.muted = !audio.muted;
    }
    syncVolume();
  });
  audio.hidden = true;
  player.querySelector('.deck').hidden = false;
}
setupPlayer();

// Each heading controls the pane immediately following it. Anchor links also reopen panes.
for (const panel of document.querySelectorAll('.window')) {
  const header = panel.querySelector('header');
  const pane = header.nextElementSibling;
  const button = document.createElement('button');
  button.className = 'fold';
  button.type = 'button';
  pane.id = panel.id + '-pane';
  button.setAttribute('aria-controls', pane.id);
  function expand(on) {
    pane.hidden = !on;
    button.textContent = on ? '[-]' : '[+]';
    button.setAttribute('aria-expanded', String(on));
    button.setAttribute('aria-label', (on ? '收合' : '展開') + header.querySelector('h2').lastChild.textContent.trim());
  }
  expand(true);
  header.append(button);
  button.addEventListener('click', () => expand(pane.hidden));
  for (const link of document.querySelectorAll('a[href="#' + panel.id + '"]')) {
    link.addEventListener('click', () => expand(true));
  }
  window.addEventListener('hashchange', () => {
    if (location.hash === '#' + panel.id || location.hash === '#' + header.id) expand(true);
  });
}

const stars = document.querySelector('.stars');
const positions = [[5,9],[18,11],[30,6],[44,14],[66,4],[93,19],[91,10],[97,28],
  [3,48],[9,63],[40,70],[55,60],[61,43],[65,55],[91,39],[96,53],[51,7],[25,70]];
positions.forEach(([x, y], n) => {
  const star = document.createElement('i');
  star.textContent = ['✧','+','⋆','*','·'][n % 5];
  star.style.left = x + '%';
  star.style.top = y + '%';
  star.style.animationDelay = -n * .43 + 's';
  stars.append(star);
});

const root = document.documentElement;
const motion = document.querySelector('.motion');
const reel = document.querySelector('.reel');
const preference = matchMedia('(prefers-reduced-motion: reduce)');
function animate(on) {
  if (on) {
    reel.parentElement.scrollLeft = 0;
    root.classList.add('animated');
  }
  root.classList.toggle('running', on);
  motion.textContent = on ? 'Ⅱ' : '▶';
  motion.title = on ? '暫停跑馬燈與特效' : '啟用跑馬燈與特效';
  motion.setAttribute('aria-label', motion.title);
  if (!on) document.querySelectorAll('.spark').forEach(node => node.remove());
}
motion.hidden = false;
animate(!preference.matches);
motion.addEventListener('click', () => animate(!root.classList.contains('running')));
preference.addEventListener('change', () => {
  if (preference.matches) root.classList.remove('animated');
  animate(!preference.matches);
});

// Keep the native hotspot. Only the short-lived trail changes with the target.
const pick = items => items[Math.floor(Math.random() * items.length)];
let last = -Infinity;
function trail(event) {
  const click = event.type === 'pointerdown';
  const target = event.target;
  if (event.pointerType !== 'mouse' || !root.classList.contains('running') ||
      lightbox.open || target.closest('input, .photo-link, .motion') ||
      (!click && (event.buttons || event.timeStamp - last < 46))) return;
  last = event.timeStamp;
  const notes = target.closest('.player button, [data-song], .playlist summary');
  const link = target.closest('a,button,summary');
  const glyphs = notes ? ['♪','♫'] : link ? ['♡','✧'] : ['+','✦','·','*'];
  for (let n = 0; n < (click ? 5 : 1); n++) {
    const spark = document.createElement('span');
    spark.className = 'spark';
    spark.setAttribute('aria-hidden', 'true');
    spark.textContent = pick(glyphs);
    spark.style.color = notes ? 'var(--aqua)' : link ? 'var(--pink)' : pick(['#ffd887','#b198ff','#fff']);
    spark.style.left = Math.min(innerWidth - 20, event.clientX + 6) + 'px';
    spark.style.top = event.clientY + 5 + 'px';
    const angle = n * Math.PI * .4;
    spark.style.setProperty('--x', (click ? 29 * Math.cos(angle) : Math.random() * 22 - 11) + 'px');
    spark.style.setProperty('--y', (click ? 29 * Math.sin(angle) : link ? -32 : 22) + 'px');
    spark.addEventListener('animationend', () => spark.remove(), { once: true });
    document.body.append(spark);
  }
}
document.addEventListener('pointermove', trail, { passive: true });
document.addEventListener('pointerdown', trail, { passive: true });
