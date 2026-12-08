// Gentle reveal-on-scroll for section content.
const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });
document.querySelectorAll('.section').forEach(section => revealObserver.observe(section));

// Scratch interaction. The card underneath is the actual save-the-date design.
(() => {
  const canvas = document.getElementById('scratchCanvas');
  const wrap = document.querySelector('.scratch-wrap');
  const prompt = document.getElementById('scratchPrompt');
  if (!canvas || !wrap) return;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let isScratching = false;
  let isRevealed = false;
  let lastProgressCheck = 0;
  let confettiFired = false;

  function drawCover() {
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const gradient = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    gradient.addColorStop(0, '#c39a55');
    gradient.addColorStop(.48, '#d9b66f');
    gradient.addColorStop(1, '#b98c49');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, rect.width, rect.height);

    // Delicate diagonal foil texture and inset gold-card border.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,248,220,.27)';
    ctx.lineWidth = 1;
    for (let x = -rect.height; x < rect.width + rect.height; x += 17) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + rect.height, rect.height); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,250,230,.72)';
    ctx.strokeRect(15, 15, rect.width - 30, rect.height - 30);
    ctx.restore();

  }

  function getPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function scratchAt(event) {
    if (!isScratching || isRevealed) return;
    const point = getPoint(event);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(point.x, point.y, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const now = performance.now();
    if (now - lastProgressCheck > 300) {
      lastProgressCheck = now;
      checkProgress();
    }
  }

  function checkProgress() {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let transparent = 0;
    let sampled = 0;
    // Sampling a grid keeps this light on mobile devices.
    const stepX = 8;
    const stepY = 8;
    for (let y = 0; y < canvas.height; y += stepY) {
      for (let x = 0; x < canvas.width; x += stepX) {
        const alphaIndex = (y * canvas.width + x) * 4 + 3;
        sampled++;
        if (pixels[alphaIndex] < 100) transparent++;
      }
    }
    if (sampled && transparent / sampled >= 0.43) revealCard();
  }

  function revealCard() {
    if (isRevealed) return;
    isRevealed = true;
    canvas.classList.add('scratched');
    if (prompt) prompt.classList.add('hidden');
    fireConfetti();
  }

  function fireConfetti() {
    if (confettiFired) return;
    confettiFired = true;
    const layer = document.createElement('canvas');
    layer.setAttribute('aria-hidden', 'true');
    Object.assign(layer.style, {
      position: 'fixed', inset: '0', width: '100%', height: '100%',
      zIndex: '100', pointerEvents: 'none'
    });
    document.body.appendChild(layer);
    const confetti = layer.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    layer.width = width * dpr;
    layer.height = height * dpr;
    confetti.scale(dpr, dpr);

    const palette = ['#c7a96d', '#f4e8c9', '#879d7c', '#d7a6a0', '#b78c50', '#e7d8b2'];
    const pieces = Array.from({ length: 190 }, () => ({
      x: width * (0.5 + (Math.random() - 0.5) * 0.34),
      y: height * 0.43 + (Math.random() - 0.5) * 35,
      vx: (Math.random() - 0.5) * 10,
      vy: -3 - Math.random() * 10,
      gravity: 0.13 + Math.random() * 0.08,
      width: 3 + Math.random() * 5,
      height: 5 + Math.random() * 8,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.22,
      color: palette[Math.floor(Math.random() * palette.length)],
      alpha: 1
    }));
    let frame = 0;
    function animate() {
      confetti.clearRect(0, 0, width, height);
      pieces.forEach(piece => {
        piece.x += piece.vx;
        piece.y += piece.vy;
        piece.vy += piece.gravity;
        piece.vx *= 0.994;
        piece.rotation += piece.spin;
        piece.alpha = Math.max(0, piece.alpha - 0.0065);
        confetti.save();
        confetti.translate(piece.x, piece.y);
        confetti.rotate(piece.rotation);
        confetti.globalAlpha = piece.alpha;
        confetti.fillStyle = piece.color;
        confetti.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height);
        confetti.restore();
      });
      frame++;
      if (frame < 190) requestAnimationFrame(animate);
      else layer.remove();
    }
    requestAnimationFrame(animate);
  }

  canvas.addEventListener('pointerdown', event => {
    if (isRevealed) return;
    isScratching = true;
    canvas.setPointerCapture?.(event.pointerId);
    event.preventDefault();
    scratchAt(event);
  });
  canvas.addEventListener('pointermove', scratchAt);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
    canvas.addEventListener(type, () => { isScratching = false; });
  });

  drawCover();
  window.addEventListener('resize', () => {
    // Don't repaint after a reveal; preserve the revealed state.
    if (!isRevealed) drawCover();
  });
})();

// Layered photo stack carousel, with both touch swiping and buttons.
(() => {
  const stage = document.getElementById('galleryStage');
  if (!stage) return;
  const cards = [...stage.querySelectorAll('.photo-card')];
  const dots = [...document.querySelectorAll('#galleryDots button')];
  let active = 1;
  function render() {
    cards.forEach((card, index) => {
      const offset = (index - active + cards.length) % cards.length;
      card.classList.remove('photo-left', 'photo-active', 'photo-right', 'photo-hidden');
      if (offset === 0) card.classList.add('photo-active');
      else if (offset === 1) card.classList.add('photo-right');
      else if (offset === cards.length - 1) card.classList.add('photo-left');
      else card.classList.add('photo-hidden');
    });
    dots.forEach((dot, index) => dot.classList.toggle('active', index === active));
  }
  function move(direction) {
    active = (active + direction + cards.length) % cards.length;
    render();
  }
  stage.querySelector('.prev').addEventListener('click', () => move(-1));
  stage.querySelector('.next').addEventListener('click', () => move(1));
  dots.forEach((dot, index) => dot.addEventListener('click', () => { active = index; render(); }));
  let startX = 0;
  stage.addEventListener('touchstart', event => { startX = event.changedTouches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', event => {
    const delta = event.changedTouches[0].clientX - startX;
    if (Math.abs(delta) > 35) move(delta < 0 ? 1 : -1);
  }, { passive: true });
  render();
})();


/* Soft lavender petals — randomized positions, fall rates and lateral drift. */
(() => {
  const canvas = document.getElementById('petalCanvas');
  if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let width=0,height=0,dpr=1,raf=0;
  const petals=[], count=14;
  const rand=(a,b)=>a+Math.random()*(b-a);
  function resize(){dpr=Math.min(window.devicePixelRatio||1,2);width=window.innerWidth;height=window.innerHeight;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);canvas.style.width=width+'px';canvas.style.height=height+'px';ctx.setTransform(dpr,0,0,dpr,0,0);}
  function makePetal(randomY=false){return{x:rand(-20,width+20),y:randomY?rand(-20,height+20):rand(-100,-20),size:rand(5.5,10.5),fall:rand(.34,.62),drift:rand(-.30,.30),sway:rand(.14,.38),swayRate:rand(.006,.014),phase:rand(0,Math.PI*2),angle:rand(0,Math.PI*2),spin:rand(-.012,.012),alpha:rand(.30,.58),tone:rand(0,1)}}
  function drawPetal(p){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.globalAlpha=p.alpha;const g=ctx.createLinearGradient(-p.size,-p.size,p.size,p.size);g.addColorStop(0,p.tone>.5?'#eee3f5':'#e4d8ef');g.addColorStop(.55,'#cbb8df');g.addColorStop(1,'#aa94c7');ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(0,0,p.size*.62,p.size*1.12,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(255,250,255,.38)';ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(0,-p.size*.75);ctx.quadraticCurveTo(p.size*.12,0,0,p.size*.78);ctx.stroke();ctx.restore();}
  function frame(){ctx.clearRect(0,0,width,height);for(const p of petals){p.phase+=p.swayRate;p.y+=p.fall;p.x+=p.drift+Math.sin(p.phase)*p.sway;p.angle+=p.spin;drawPetal(p);if(p.y>height+24||p.x<-35||p.x>width+35)Object.assign(p,makePetal(false));}raf=requestAnimationFrame(frame);}
  resize();for(let i=0;i<count;i++)petals.push(makePetal(true));window.addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(raf);else if(!raf)raf=requestAnimationFrame(frame)});frame();
})();


/* Reception background music: attempt autoplay on load, with a persistent play/pause control.
   Mobile browsers may block audible autoplay until the visitor interacts with the page. */
(() => {
  const music = document.getElementById('reception-music');
  const toggle = document.getElementById('music-toggle');
  if (!music || !toggle) return;
  const icon = toggle.querySelector('.music-toggle-icon');

  function syncControl() {
    const playing = !music.paused && !music.ended;
    if (icon) icon.textContent = playing ? 'Ⅱ' : '▶';
    toggle.setAttribute('aria-label', playing ? 'Pause background music' : 'Play background music');
    toggle.setAttribute('aria-pressed', String(playing));
  }

  music.volume = 1.0;
  music.addEventListener('play', syncControl);
  music.addEventListener('pause', syncControl);
  music.addEventListener('ended', syncControl);

  // Attempt immediately when the invitation loads. Some mobile browsers block
  // audible autoplay; in that case, start on the visitor's first interaction
  // anywhere on the page (not only when the music button is pressed).
  function tryStartMusic() {
    if (!music.paused) return;
    const startAttempt = music.play();
    if (startAttempt && typeof startAttempt.then === 'function') {
      startAttempt.then(() => {
        syncControl();
        removeStartListeners();
      }).catch(syncControl);
    } else {
      syncControl();
      if (!music.paused) removeStartListeners();
    }
  }

  function removeStartListeners() {
    document.removeEventListener('pointerdown', tryStartMusic, true);
    document.removeEventListener('touchstart', tryStartMusic, true);
    document.removeEventListener('keydown', tryStartMusic, true);
  }

  const startAttempt = music.play();
  if (startAttempt && typeof startAttempt.then === 'function') {
    startAttempt.then(() => {
      syncControl();
      removeStartListeners();
    }).catch(() => {
      syncControl();
      document.addEventListener('pointerdown', tryStartMusic, true);
      document.addEventListener('touchstart', tryStartMusic, true);
      document.addEventListener('keydown', tryStartMusic, true);
    });
  } else {
    syncControl();
    if (music.paused) {
      document.addEventListener('pointerdown', tryStartMusic, true);
      document.addEventListener('touchstart', tryStartMusic, true);
      document.addEventListener('keydown', tryStartMusic, true);
    }
  }

  toggle.addEventListener('click', () => {
    if (music.paused) {
      music.play().then(syncControl).catch(syncControl);
    } else {
      music.pause();
      syncControl();
    }
  });
})();
