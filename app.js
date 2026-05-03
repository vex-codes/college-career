
/* --- Custom Cursor --- */
function initCursor() {
  const glow = document.querySelector('.cursor-glow');
  const dot = document.querySelector('.cursor-dot');
  if (!glow || !dot || window.matchMedia('(pointer: coarse)').matches) return;

  let mx = 0, my = 0, gx = 0, gy = 0;

  document.addEventListener('mousemove', e => {
    mx = e.clientX; my = e.clientY;
    dot.style.left = mx + 'px';
    dot.style.top = my + 'px';
  });

  document.addEventListener('mousedown', () => dot.classList.add('clicking'));
  document.addEventListener('mouseup', () => dot.classList.remove('clicking'));

  // Smooth glow follow
  function moveGlow() {
    gx += (mx - gx) * 0.08;
    gy += (my - gy) * 0.08;
    glow.style.left = gx + 'px';
    glow.style.top = gy + 'px';
    requestAnimationFrame(moveGlow);
  }
  moveGlow();
}

/* --- Scroll Progress Bar --- */
function initScrollProgress() {
  const bar = document.querySelector('.scroll-progress');
  if (!bar) return;
  window.addEventListener('scroll', () => {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (window.scrollY / h * 100) + '%';
  }, { passive: true });
}

/* --- Scroll Reveal --- */
function initReveal() {
  const obs = new IntersectionObserver(entries => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        // Calculate a slight delay based on the element's horizontal position
        // This staggers the reveal for grid items naturally!
        const rect = e.target.getBoundingClientRect();
        const delay = Math.max(0, Math.min((rect.left / window.innerWidth) * 400, 400));
        
        setTimeout(() => {
          e.target.classList.add('vis');
        }, delay);
        obs.unobserve(e.target);
      }
    });
  }, { threshold: 0.02, rootMargin: '0px 0px -20px 0px' });
  
  document.querySelectorAll('.rv, .tcard, .tl-item').forEach(el => obs.observe(el));
}

/* --- Trading Cards: Flip + 3D Tilt --- */
function initCards() {
  document.querySelectorAll('.tcard').forEach(card => {
    const inner = card.querySelector('.tcard-inner');

    // Flip
    card.addEventListener('click', () => {
      card.classList.toggle('flipped');
      // Reset inline transform so the CSS class can take over
      if (card.classList.contains('flipped')) {
        inner.style.transform = 'rotateY(180deg)';
      } else {
        inner.style.transform = '';
      }
    });
    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'button');
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        card.click(); // reuse the click handler
      }
    });

    // 3D tilt on mousemove (front side only)
    card.addEventListener('mousemove', e => {
      if (card.classList.contains('flipped')) return;
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      inner.style.transform =
        `rotateY(${x * 12}deg) rotateX(${-y * 12}deg)`;
    });

    card.addEventListener('mouseleave', () => {
      if (!card.classList.contains('flipped')) {
        inner.style.transform = '';
      }
    });
  });
}

/* --- Map Hub Interaction --- */
function initMapHubs() {
  const cards = document.querySelectorAll('.hub-card');
  const pins = document.querySelectorAll('.hub-pin');

  cards.forEach(card => {
    card.addEventListener('mouseenter', () => {
      const hub = card.dataset.hub;
      cards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      pins.forEach(p => {
        p.style.opacity = p.dataset.hub === hub ? '1' : '0.3';
        if (p.dataset.hub === hub) p.style.transform = 'scale(1.3)';
        else p.style.transform = 'scale(1)';
      });
    });
    card.addEventListener('mouseleave', () => {
      pins.forEach(p => { p.style.opacity = '1'; p.style.transform = 'scale(1)'; });
      cards.forEach(c => c.classList.remove('active'));
    });
  });

  pins.forEach(pin => {
    pin.addEventListener('mouseenter', () => {
      const hub = pin.dataset.hub;
      cards.forEach(c => {
        c.classList.toggle('active', c.dataset.hub === hub);
      });
    });
    pin.addEventListener('mouseleave', () => {
      cards.forEach(c => c.classList.remove('active'));
    });
  });
}



/* --- Interactive WebGL Dot Grid Shader --- */
function initShader() {
  const canvas = document.getElementById('shader-bg');
  if (!canvas) return;
  const gl = canvas.getContext('webgl');
  if (!gl) return;

  let mouse = { x: 0.5, y: 0.5 };
  document.addEventListener('mousemove', e => {
    mouse.x = e.clientX / window.innerWidth;
    mouse.y = 1.0 - e.clientY / window.innerHeight;
  });

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  resize();
  window.addEventListener('resize', resize);

  const vs = `attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
  const fs = `
  precision mediump float;
  uniform float t;
  uniform vec2 r;
  uniform vec2 m;

  void main(){
    // Normalized pixel coords
    vec2 uv = gl_FragCoord.xy / r;

    // Grid settings — spacing adapts to screen
    float gridSize = 40.0;
    vec2 gridUV = gl_FragCoord.xy / gridSize;

    // Cell center
    vec2 cell = floor(gridUV) + 0.5;
    vec2 cellUV = fract(gridUV) - 0.5;

    // Normalized cell position (0-1 range)
    vec2 cellNorm = cell * gridSize / r;

    // Slow drift — each dot drifts slightly based on its position
    float drift = sin(cell.x * 0.3 + cell.y * 0.5 + t * 0.4) * 0.06;
    float drift2 = cos(cell.y * 0.4 - cell.x * 0.2 + t * 0.3) * 0.06;
    vec2 offset = vec2(drift, drift2);

    // Distance from pixel to dot center (with drift)
    float d = length(cellUV - offset);

    // Breathing — dots pulse in and out with staggered phase
    float phase = cell.x * 0.7 + cell.y * 0.9;
    float breathe = 0.5 + 0.5 * sin(t * 0.8 + phase);

    // Base dot radius
    float baseRadius = 0.08 + breathe * 0.06;

    // Mouse proximity glow — dots near cursor get bigger and brighter
    float mouseDist = length(cellNorm - m);
    float mouseGlow = smoothstep(0.35, 0.0, mouseDist);
    baseRadius += mouseGlow * 0.1;

    // Dot shape — smooth circle
    float dot = smoothstep(baseRadius + 0.03, baseRadius - 0.01, d);

    // Color — warm orange-amber tones, brighter near mouse
    vec3 baseColor = vec3(0.95, 0.55, 0.15);  // orange
    vec3 glowColor = vec3(1.0, 0.75, 0.3);    // bright amber
    vec3 color = mix(baseColor, glowColor, mouseGlow);

    // Dim dots based on distance from center for vignette feel
    float vignette = 1.0 - smoothstep(0.3, 1.2, length(uv - 0.5) * 1.4);

    // Combine: dot * color * breathing intensity * vignette
    float intensity = dot * (0.25 + breathe * 0.35 + mouseGlow * 0.6) * vignette;
    vec3 finalColor = color * intensity;

    gl_FragColor = vec4(finalColor, 1.0);
  }`;

  function compile(src, type) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(s));
    }
    return s;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(vs, gl.VERTEX_SHADER));
  gl.attachShader(prog, compile(fs, gl.FRAGMENT_SHADER));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);

  const uT = gl.getUniformLocation(prog, 't');
  const uR = gl.getUniformLocation(prog, 'r');
  const uM = gl.getUniformLocation(prog, 'm');

  function draw(time) {
    gl.uniform1f(uT, time * 0.001);
    gl.uniform2f(uR, canvas.width, canvas.height);
    gl.uniform2f(uM, mouse.x, mouse.y);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

/* --- Parallax Scroll --- */
function initParallax() {
  const hero = document.querySelector('.hero');
  const blobs = document.querySelectorAll('.blob');

  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (hero) {
      hero.style.transform = `translateY(${y * 0.15}px)`;
      hero.style.opacity = Math.max(0, 1 - y / 600);
    }
    blobs.forEach((b, i) => {
      b.style.transform = `translateY(${y * (0.03 + i * 0.02)}px)`;
    });
  }, { passive: true });
}

/* --- Easter Eggs --- */
function initEasterEggs() {
  // 1. Konami Code -> Hacker Mode
  const konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let kPos = 0;
  window.addEventListener('keydown', e => {
    if (e.key === konami[kPos] || e.key === konami[kPos].toLowerCase()) {
      kPos++;
      if (kPos === konami.length) {
        kPos = 0;
        document.body.classList.toggle('hacker-mode');
        console.log('Matrix protocol initiated...');
      }
    } else {
      kPos = 0;
    }
  });

  // 2. Click the Owl -> Spin
  const owl = document.querySelector('.rice-icon');
  if (owl) {
    let clicks = 0;
    owl.style.cursor = 'pointer';
    owl.style.display = 'inline-block'; // needed for transform
    owl.addEventListener('click', () => {
      clicks++;
      if (clicks === 5) {
        owl.style.transition = 'transform 1s cubic-bezier(0.16,1,0.3,1)';
        owl.style.transform = 'rotate(1080deg) scale(1.5)';
        setTimeout(() => {
          owl.style.transform = 'rotate(0) scale(1)';
          clicks = 0;
        }, 1200);
      } else {
        owl.style.transform = `scale(${1 + clicks * 0.1})`;
      }
    });
  }
}

/* --- Chart Toggle & Animation --- */
function initGraphs() {
  const views = {
    'v-salary': document.getElementById('v-salary'),
    'v-tuition': document.getElementById('v-tuition')
  };
  
  function triggerBars(viewId) {
    const view = views[viewId];
    if (!view) return;
    view.querySelectorAll('.bar-fill').forEach(fill => {
      const w = fill.getAttribute('data-w');
      fill.style.width = '0px';
      
      setTimeout(() => {
        fill.style.width = w;
      }, 50);
      
      // Animate numbers inside the bar
      if (!fill.dataset.finalText) fill.dataset.finalText = fill.innerText;
      const finalValStr = fill.dataset.finalText;
      const valMatch = finalValStr.match(/[0-9,]+/);
      if (valMatch) {
        const numStr = valMatch[0];
        const finalNum = parseInt(numStr.replace(/,/g, ''), 10);
        let startTimestamp = null;
        const duration = 1200;
        const step = (timestamp) => {
          if (!startTimestamp) startTimestamp = timestamp;
          const progress = Math.min((timestamp - startTimestamp) / duration, 1);
          const easeProgress = 1 - Math.pow(1 - progress, 3);
          const currentNum = Math.floor(easeProgress * finalNum);
          fill.innerText = finalValStr.replace(numStr, currentNum.toLocaleString());
          if (progress < 1) window.requestAnimationFrame(step);
          else fill.innerText = finalValStr;
        };
        window.requestAnimationFrame(step);
      }
    });
  }

  document.querySelectorAll('.toggle-btn').forEach(btn => {
    // Click toggle
    btn.addEventListener('click', e => {
      document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
      const target = btn.getAttribute('data-t');
      Object.keys(views).forEach(k => {
        if (k === target) {
          views[k].style.display = 'block';
          triggerBars(k);
        } else {
          views[k].style.display = 'none';
        }
      });
    });

    // Magnetic Hover Effect
    btn.addEventListener('mousemove', e => {
      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;
      btn.style.transform = `translate(${x * 0.3}px, ${y * 0.3}px)`;
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.transform = 'translate(0px, 0px)';
    });
  });

  // Intersection Observer for initial trigger
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        triggerBars('v-salary');
        obs.disconnect(); // Only trigger once
      }
    });
  }, { threshold: 0.1 });
  
  const chartBox = document.querySelector('.chart-box');
  if (chartBox) obs.observe(chartBox);
}

/* --- Animated Counters --- */
function initCounters() {
  const obs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const target = parseInt(el.dataset.count);
        const prefix = el.dataset.prefix || '';
        const suffix = el.dataset.suffix || '';
        let current = 0;
        const step = Math.ceil(target / 60);
        const timer = setInterval(() => {
          current += step;
          if (current >= target) { current = target; clearInterval(timer); }
          el.textContent = prefix + current.toLocaleString() + suffix;
        }, 25);
        obs.unobserve(el);
      }
    });
  }, { threshold: 0.05 });
  document.querySelectorAll('[data-count]').forEach(el => obs.observe(el));
}

// Initialize everything on DOM Load
document.addEventListener('DOMContentLoaded', () => {
  initShader();
  initCursor();
  initScrollProgress();
  initReveal();
  initCards();
  initMapHubs();
  initGraphs();
  initCounters();
  initParallax();
  initEasterEggs();
});
