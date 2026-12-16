// Mobile menu
const menuBtn = document.querySelector('.menu-btn');
menuBtn.addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  menuBtn.setAttribute('aria-expanded', open);
  menuBtn.textContent = open ? '✕' : '☰';
});

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2, .9, .2, 1)';
const BG = 'rgb(18 16 15 / .94)'; // sama dengan background .lightbox di style.css

// Tab Works: tampilkan panel sesuai #hash di URL (default: panel pertama)
const panels = [...document.querySelectorAll('.tab-panel')];
if (panels.length) {
  const tabs = [...document.querySelectorAll('.tabs a')];
  const showTab = () => {
    const id = panels.some(p => `#${p.id}` === location.hash) ? location.hash.slice(1) : panels[0].id;
    panels.forEach(p => { p.hidden = p.id !== id; });
    tabs.forEach(t => t.toggleAttribute('aria-current', t.hash === `#${id}`));
  };
  tabs.forEach(t => t.addEventListener('click', e => {
    e.preventDefault(); // jangan lompat ke panel, tetap di atas
    history.replaceState(null, '', t.hash);
    showTab();
  }));
  addEventListener('hashchange', showTab);
  showTab();
}

// Urutan asli semua tile (dipakai lightbox)
const tiles = [...document.querySelectorAll('.gallery a')];

// "See more / See less": galeri dengan data-limit="15" hanya menampilkan 15 tile pertama.
// Sisa tile tetap di galeri yang sama, jadi semua kolom disusun ulang rapi oleh browser.
document.querySelectorAll('.gallery[data-limit]').forEach(g => {
  const extra = [...g.children].slice(Number(g.dataset.limit));
  if (!extra.length) return;
  const btn = document.createElement('button');
  btn.className = 'see-more';
  const set = open => {
    extra.forEach(a => { a.hidden = !open; });
    btn.textContent = open ? 'See less' : `See more (${extra.length})`;
    btn.setAttribute('aria-expanded', open);
  };
  btn.onclick = () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    set(open);
    if (!open) btn.scrollIntoView({ block: 'center' }); // galeri memendek: bawa tombol kembali ke layar
  };
  set(false);
  g.after(btn);
});

// Galeri (Home + Works): tile muncul dari bawah saat di-scroll
if (tiles.length && 'IntersectionObserver' in window) {
  const reveal = (a, delay) => {
    const media = a.querySelector('img, video');
    const go = () => { a.style.setProperty('--delay', `${delay}s`); a.classList.add('in'); };
    const ready = media.tagName === 'VIDEO' ? media.readyState >= 2 : media.complete;
    ready ? go() : media.addEventListener(media.tagName === 'VIDEO' ? 'loadeddata' : 'load', go, { once: true });
    media.addEventListener('error', go, { once: true });
  };
  const io = new IntersectionObserver(entries => {
    entries.filter(e => e.isIntersecting)
      .map(e => ({ a: e.target, r: e.boundingClientRect }))
      .sort((p, q) => p.r.top - q.r.top || p.r.left - q.r.left)
      .forEach(({ a }, rank) => { io.unobserve(a); reveal(a, rank * 0.05); });
  }, { rootMargin: '0px 0px -6% 0px' });
  tiles.forEach(a => io.observe(a));
} else {
  tiles.forEach(a => a.classList.add('in'));
}

// Video galeri: putar hanya saat terlihat di layar, jeda saat keluar layar atau di tab lain
const vids = document.querySelectorAll('.gallery video');
if (vids.length && 'IntersectionObserver' in window) {
  const vio = new IntersectionObserver(entries => entries.forEach(e => {
    e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause();
  }));
  vids.forEach(v => vio.observe(v));
} else {
  vids.forEach(v => v.play().catch(() => {}));
}

// Lightbox: semua <a> di dalam .gallery, href = gambar/video ukuran penuh.
// Gambar membesar dari thumbnail saat dibuka dan kembali saat ditutup.
const links = tiles;
if (links.length) {
  document.body.insertAdjacentHTML('beforeend', `
    <dialog class="lightbox">
      <button class="lb-btn lb-close" aria-label="Tutup">✕</button>
      <button class="lb-btn lb-prev" aria-label="Sebelumnya">‹</button>
      <img alt="">
      <video controls loop playsinline hidden></video>
      <button class="lb-btn lb-next" aria-label="Berikutnya">›</button>
    </dialog>`);
  const box = document.querySelector('.lightbox');
  const bigImg = box.querySelector('img');
  const bigVid = box.querySelector('video');
  let big = bigImg; // elemen yang sedang tampil: <img> atau <video>
  const thumbOf = n => links[n].querySelector('img, video');
  let i = 0;
  let closing = false;

  // Ukuran gambar besar dihitung dari rasio thumbnail, supaya posisinya pasti sebelum file penuh selesai dimuat
  const fit = thumb => {
    const ratio = (thumb.naturalHeight || thumb.videoHeight) / (thumb.naturalWidth || thumb.videoWidth) || 1;
    let w = Math.min(innerWidth * 0.9, 1400);
    let h = w * ratio;
    if (h > innerHeight * 0.86) { h = innerHeight * 0.86; w = h / ratio; }
    big.style.width = `${w}px`;
    big.style.height = `${h}px`;
  };

  // Transform yang menempatkan gambar besar tepat di atas thumbnail
  const overThumb = thumb => {
    const a = thumb.getBoundingClientRect();
    const b = big.getBoundingClientRect();
    const s = a.width / b.width;
    return `translate(${a.left - b.left}px, ${a.top + a.height / 2 - (b.top + b.height * s / 2)}px) scale(${s})`;
  };

  const show = n => {
    links[i].style.visibility = '';
    i = (n + links.length) % links.length;
    const thumb = thumbOf(i);
    links[i].style.visibility = 'hidden';
    const isVid = thumb.tagName === 'VIDEO';
    big = isVid ? bigVid : bigImg;
    bigImg.hidden = isVid;
    bigVid.hidden = !isVid;
    fit(thumb);
    if (isVid) {
      // Video: putar file dari href dengan suara + kontrol, lanjut dari detik yang sama dengan thumbnail
      bigVid.src = links[i].href;
      bigVid.currentTime = thumb.currentTime;
      bigVid.play().catch(() => {});
      return;
    }
    bigVid.pause();
    bigVid.removeAttribute('src');
    big.src = thumb.currentSrc || thumb.src; // thumbnail sudah ada di cache, tampil instan
    big.alt = thumb.alt;
    const want = i;
    const full = new Image();
    full.onload = () => { if (i === want && box.open) big.src = full.src; };
    full.src = links[i].href;
  };

  const open = n => {
    closing = false;
    show(n);
    box.showModal();
    if (still) return;
    big.animate([{ transform: overThumb(thumbOf(i)) }, { transform: 'none' }], { duration: 520, easing: EASE });
    box.animate([{ backgroundColor: 'rgb(18 16 15 / 0)' }, { backgroundColor: BG }], { duration: 360, easing: 'ease' });
  };

  const step = d => {
    let n = i;
    do n = (n + d + links.length) % links.length; while (!links[n].getClientRects().length); // lewati tile tersembunyi (belum di-"See more" atau di tab lain)
    show(n);
    if (!still) big.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE });
  };

  const close = () => {
    if (closing) return;
    closing = true;
    const done = () => {
      box.close();
      bigVid.pause();
      bigVid.removeAttribute('src');
      links[i].style.visibility = '';
      [...box.getAnimations(), ...big.getAnimations()].forEach(a => a.cancel());
    };
    if (still) return done();
    box.animate([{ backgroundColor: BG }, { backgroundColor: 'rgb(18 16 15 / 0)' }], { duration: 380, easing: 'ease', fill: 'forwards' });
    big.animate([{ transform: 'none' }, { transform: overThumb(thumbOf(i)) }], { duration: 380, easing: EASE, fill: 'forwards' })
      .finished.then(done);
  };

  links.forEach((a, n) => a.addEventListener('click', e => { e.preventDefault(); open(n); }));
  box.querySelector('.lb-close').onclick = close;
  box.querySelector('.lb-prev').onclick = () => step(-1);
  box.querySelector('.lb-next').onclick = () => step(1);
  bigImg.onclick = close; // klik video = play/pause lewat kontrolnya, bukan menutup
  box.addEventListener('click', e => { if (e.target === box) close(); });
  box.addEventListener('cancel', e => { e.preventDefault(); close(); }); // Esc
  document.addEventListener('keydown', e => {
    if (!box.open || closing) return;
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
}
