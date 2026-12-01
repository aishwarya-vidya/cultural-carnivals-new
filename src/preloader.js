import LOGO_SRC from './assets/carnivals-logo1.png'
import './preloader.css'

/* Culture Carnivals 3D preloader: about 2.4 s in total. It waits for the real page load (never longer than 2.6 s). */
;(function () {
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches
  var cols = ['#E91E78', '#FFC928', '#7B2FBE', '#1BA6C9', '#F39A24', '#2BB673', '#C21868']
  var icons = ['🛍️', '🎤', '💃', '🍛', '👥', '🎪', '📅']
  var msgs = ['Setting up the stalls…', 'Tuning the music…', 'Spicing up the food stalls…', 'Hanging the colourful bunting…', 'Welcome to the carnival! 🎉']
  var N = 15, DUR = RM ? 900 : 1800, CAP = 2600

  var root = document.createElement('div')
  root.className = 'ccl'
  root.setAttribute('role', 'progressbar')
  root.setAttribute('aria-label', 'Loading Culture Carnivals')
  root.setAttribute('aria-valuemin', '0')
  root.setAttribute('aria-valuemax', '100')
  root.setAttribute('aria-valuenow', '0')
  root.innerHTML =
    '<div class="ccl-stage"><div class="ccl-bokeh"></div>' +
    '<div class="ccl-bunting" aria-hidden="true"><svg viewBox="0 0 100 96" preserveAspectRatio="none"><path d="M0,6 Q50,66 100,6" fill="none" stroke="#FFF4FA" stroke-opacity=".7" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><div class="ccl-flags"></div></div>' +
    '<div class="ccl-scene"><div class="ccl-halo"></div><div class="ccl-floor"></div><div class="ccl-rig"></div><div class="ccl-coin"></div></div>' +
    '<div class="ccl-hud"><div class="ccl-msg" aria-live="polite"></div></div>'
  document.body.appendChild(root)
  document.documentElement.classList.add('ccl-lock')

  var q = function (s) { return root.querySelector(s) }
  var stage = q('.ccl-stage'), scene = q('.ccl-scene'), coin = q('.ccl-coin'), rig = q('.ccl-rig'), halo = q('.ccl-halo')
  var msgEl = q('.ccl-msg')
  var flags = [], chips = []

  /* coin: gold edge layers plus a logo on both faces */
  var h = ''
  for (var i = -6; i <= 6; i++) h += '<div class="ccl-edge" style="transform:translateZ(' + i * 2 + 'px)"></div>'
  h += '<div class="ccl-face" style="transform:translateZ(14px)"><img src="' + LOGO_SRC + '" alt=""></div>'
  h += '<div class="ccl-face" style="transform:rotateY(180deg) translateZ(14px)"><img src="' + LOGO_SRC + '" alt=""></div>'
  coin.innerHTML = h

  icons.forEach(function (ic, i) {
    var d = document.createElement('div')
    d.className = 'ccl-chip'
    d.style.setProperty('--c', cols[i])
    d.textContent = ic
    d.setAttribute('aria-hidden', 'true')
    rig.appendChild(d)
    chips.push(d)
  })
  for (var i = 0; i < N; i++) {
    var t = i / (N - 1), f = document.createElement('i')
    f.className = 'ccl-flag'
    f.style.setProperty('--c', cols[i % cols.length])
    f.style.left = t * 100 + '%'
    f.style.top = 5 + 120 * t * (1 - t) + 'px'
    q('.ccl-flags').appendChild(f)
    flags.push(f)
  }
  for (var i = 0; i < 16; i++) {
    var b = document.createElement('i'), s = 14 + Math.random() * 34
    b.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + Math.random() * 100 + '%;background:' + cols[i % 7] +
      ';animation-duration:' + (9 + Math.random() * 10) + 's;animation-delay:-' + Math.random() * 14 + 's'
    q('.ccl-bokeh').appendChild(b)
  }

  var ease = function (t) { return 1 - Math.pow(1 - t, 3) }
  var T0 = performance.now(), loaded = document.readyState === 'complete', done = false, raf, mx = 0, my = 0, sx = 0, sy = 0, lastMsg = -1
  addEventListener('load', function () { loaded = true })
  addEventListener('pointermove', function (e) { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5 })

  function frame(now) {
    var el = now - T0, t = Math.min(1, el / DUR)
    var p = t < 1 ? 1 - Math.pow(1 - t, 2.1) : 1
    if (!loaded && el < CAP) p = Math.min(p, 0.94)
    var w = scene.offsetWidth, R = w * 0.82
    sx += (mx - sx) * 0.06; sy += (my - sy) * 0.06
    var spin = RM ? 0 : 720 * ease(p), bob = RM ? 0 : Math.sin(now / 600) * w * 0.012
    coin.style.transform = 'translateY(' + bob + 'px) rotateY(' + spin + 'deg)'
    scene.style.transform = 'rotateX(' + -sy * 16 + 'deg) rotateY(' + sx * 22 + 'deg)'
    halo.style.opacity = 0.55 + 0.45 * p
    var k = p > 0.9 ? 1 - (p - 0.9) / 0.1 : 1, r = R * k
    chips.forEach(function (c, i) {
      var a = (i * Math.PI * 2) / chips.length + (RM ? 0 : now / 1500) + p * 3
      var x = Math.sin(a) * r, z = Math.cos(a) * r, y = Math.sin(a + 1) * w * 0.06 * k + w * 0.1
      c.style.transform = 'translate3d(' + x + 'px,' + y + 'px,' + z + 'px) scale(' + (0.4 + 0.6 * k) + ')'
      c.style.opacity = k < 0.05 ? 0 : 1
    })
    var pct = Math.round(p * 100)
    root.setAttribute('aria-valuenow', pct)
    var mi = Math.min(msgs.length - 1, Math.floor(p * msgs.length))
    if (mi !== lastMsg) { lastMsg = mi; msgEl.textContent = msgs[mi] }
    flags.forEach(function (f, i) { if (i < p * N) f.classList.add('on') })
    if (p >= 1 && !done) { done = true; finish(); return }
    raf = requestAnimationFrame(frame)
  }

  function burst() {
    if (RM) return
    for (var i = 0; i < 44; i++) {
      var c = document.createElement('i')
      c.className = 'ccl-confetti'
      c.style.background = cols[i % 7]
      stage.appendChild(c)
      var a = Math.random() * Math.PI * 2, d = 140 + Math.random() * Math.min(innerWidth, innerHeight) * 0.45
      c.animate(
        [{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 },
         { transform: 'translate(calc(-50% + ' + Math.cos(a) * d + 'px),calc(-50% + ' + (Math.sin(a) * d + 90) + 'px)) rotate(' + Math.random() * 720 + 'deg)', opacity: 0 }],
        { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }
      ).onfinish = (function (el) { return function () { el.remove() } })(c)
    }
  }

  function finish() {
    msgEl.textContent = msgs[msgs.length - 1]
    coin.style.transition = 'transform .5s cubic-bezier(.3,1.6,.5,1)'
    coin.style.transform = 'translateY(0) rotateY(720deg) scale(1.12)'
    burst()
    /* soft fade-out onto the site */
    setTimeout(function () { root.classList.add('out'); document.documentElement.classList.remove('ccl-lock') }, RM ? 50 : 450)
    setTimeout(function () { cancelAnimationFrame(raf); root.remove() }, RM ? 200 : 1100)
  }

  raf = requestAnimationFrame(frame)
})()