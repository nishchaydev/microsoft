/* ============================================================
   AI COWORKER OS — Application JavaScript
   Particle Canvas · Knowledge Graph · Counters · Animations
   ============================================================ */

'use strict';

// ============================================================
// 1. BACKGROUND CANVAS — Neural Network Particles
// ============================================================
(function initBgCanvas() {
  const canvas = document.getElementById('bgCanvas');
  const ctx = canvas.getContext('2d');
  let W, H, particles, animId;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function Particle() {
    this.reset();
  }
  Particle.prototype.reset = function () {
    this.x = Math.random() * W;
    this.y = Math.random() * H;
    this.vx = (Math.random() - 0.5) * 0.3;
    this.vy = (Math.random() - 0.5) * 0.3;
    this.r = Math.random() * 1.5 + 0.5;
    this.alpha = Math.random() * 0.4 + 0.1;
    this.color = Math.random() > 0.5 ? '#3b82f6' : '#a855f7';
  };
  Particle.prototype.update = function () {
    this.x += this.vx;
    this.y += this.vy;
    if (this.x < 0 || this.x > W || this.y < 0 || this.y > H) this.reset();
  };

  function init() {
    resize();
    const count = Math.min(120, Math.floor(W * H / 12000));
    particles = Array.from({ length: count }, () => new Particle());
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    // Draw connections
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 150) {
          const alpha = (1 - dist / 150) * 0.12;
          ctx.beginPath();
          ctx.strokeStyle = `rgba(59, 130, 246, ${alpha})`;
          ctx.lineWidth = 0.5;
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
    }

    // Draw particles
    particles.forEach(p => {
      p.update();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    animId = requestAnimationFrame(draw);
  }

  init();
  draw();
  window.addEventListener('resize', () => {
    cancelAnimationFrame(animId);
    init();
    draw();
  });
})();

// ============================================================
// 2. HERO PARTICLES — Floating Dots in Hero Section
// ============================================================
(function initHeroParticles() {
  const container = document.getElementById('particles');
  if (!container) return;

  for (let i = 0; i < 30; i++) {
    const dot = document.createElement('div');
    dot.style.cssText = `
      position: absolute;
      width: ${Math.random() * 4 + 2}px;
      height: ${Math.random() * 4 + 2}px;
      border-radius: 50%;
      background: ${Math.random() > 0.5 ? 'rgba(59,130,246,0.6)' : 'rgba(168,85,247,0.6)'};
      left: ${Math.random() * 100}%;
      top: ${Math.random() * 100}%;
      animation: floatParticle ${6 + Math.random() * 6}s ease-in-out ${Math.random() * 4}s infinite;
      pointer-events: none;
      filter: blur(${Math.random() > 0.7 ? 1 : 0}px);
    `;
    container.appendChild(dot);
  }

  const style = document.createElement('style');
  style.textContent = `
    @keyframes floatParticle {
      0%, 100% { transform: translateY(0px) translateX(0px); opacity: 0.4; }
      33% { transform: translateY(-${10 + Math.random() * 20}px) translateX(${5 + Math.random() * 10}px); opacity: 0.8; }
      66% { transform: translateY(-${5 + Math.random() * 15}px) translateX(-${5 + Math.random() * 10}px); opacity: 0.6; }
    }
  `;
  document.head.appendChild(style);
})();

// ============================================================
// 3. NAVBAR — Scroll Behavior
// ============================================================
(function initNavbar() {
  const navbar = document.getElementById('navbar');
  const hamburger = document.getElementById('hamburger');

  window.addEventListener('scroll', () => {
    if (window.scrollY > 60) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  }, { passive: true });

  // Active link highlighting
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-links a');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        navLinks.forEach(link => {
          link.style.color = '';
          link.style.background = '';
          if (link.getAttribute('href') === '#' + entry.target.id) {
            link.style.color = 'var(--text-primary)';
          }
        });
      }
    });
  }, { threshold: 0.4 });

  sections.forEach(s => observer.observe(s));

  // Mobile hamburger (simple toggle)
  hamburger && hamburger.addEventListener('click', () => {
    const links = document.querySelector('.nav-links');
    const isOpen = links.style.display === 'flex';
    links.style.display = isOpen ? '' : 'flex';
    links.style.flexDirection = 'column';
    links.style.position = 'absolute';
    links.style.top = '70px';
    links.style.left = '0';
    links.style.right = '0';
    links.style.background = 'rgba(2,11,24,0.97)';
    links.style.padding = '1rem 2rem';
    links.style.borderBottom = '1px solid rgba(255,255,255,0.08)';
    links.style.backdropFilter = 'blur(20px)';
    links.style.zIndex = '200';
    if (isOpen) links.style.display = 'none';
  });
})();

// ============================================================
// 4. COUNTER ANIMATION — Metric Numbers
// ============================================================
(function initCounters() {
  const counters = document.querySelectorAll('.counter');

  const animate = (el) => {
    const target = parseInt(el.getAttribute('data-target'), 10);
    const duration = 2000;
    const start = performance.now();

    const step = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out-cubic
      el.textContent = Math.floor(eased * target).toLocaleString();
      if (progress < 1) requestAnimationFrame(step);
    };

    requestAnimationFrame(step);
  };

  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animate(entry.target);
        counterObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(c => counterObserver.observe(c));
})();

// ============================================================
// 5. SCROLL ANIMATIONS — Fade In Elements
// ============================================================
(function initScrollAnimations() {
  const elements = document.querySelectorAll(
    '.glass-card, .problem-card, .workflow-step, .metric-card, ' +
    '.nt-card, .dos-step, .arch-layer, .ts-category, .analytics-card, ' +
    '.security-card, .node-types, .gap-visual, .tech-stack'
  );

  elements.forEach((el, i) => {
    el.classList.add('animate-in');
    el.style.transitionDelay = `${(i % 4) * 0.08}s`;
  });

  const animObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

  elements.forEach(el => animObserver.observe(el));
})();

// ============================================================
// 6. KNOWLEDGE GRAPH CANVAS — Interactive Node Graph
// ============================================================
(function initKnowledgeGraph() {
  const canvas = document.getElementById('knowledgeGraph');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let W, H, nodes, edges, animId, mouse = { x: -999, y: -999 };

  const COLORS = {
    employee: '#10b981',
    project: '#3b82f6',
    decision: '#a855f7',
    meeting: '#f59e0b',
    risk: '#ef4444',
    repo: '#14b8a6'
  };

  const NODE_TYPES = ['employee', 'project', 'decision', 'meeting', 'risk', 'repo'];

  const NODE_LABELS = {
    employee: ['Arjun K.', 'Priya M.', 'Tarun S.', 'Sanjay R.', 'Meera P.', 'Rohan V.', 'Anita J.'],
    project: ['Auth Service', 'Payment API', 'UI Platform', 'Data Pipeline', 'Infra v2'],
    decision: ['Use JDK 8', 'REST only', 'AES-256', 'PostgreSQL', 'Docker K8s'],
    meeting: ['Sprint #12', 'Architecture Review', 'Q2 Planning'],
    risk: ['Bus Factor!', 'Orphaned Repo', 'Stale Owner'],
    repo: ['auth-service', 'payment-svc', 'ui-platform', 'data-pipe']
  };

  function createNodes() {
    nodes = [];
    NODE_TYPES.forEach(type => {
      const labels = NODE_LABELS[type];
      labels.forEach((label, idx) => {
        nodes.push({
          id: `${type}-${idx}`,
          type,
          label,
          x: 80 + Math.random() * (W - 160),
          y: 60 + Math.random() * (H - 120),
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.4,
          r: type === 'decision' ? 10 : type === 'employee' ? 12 : 9,
          pulse: Math.random() * Math.PI * 2,
          hovered: false
        });
      });
    });

    // Create random edges
    edges = [];
    for (let i = 0; i < nodes.length; i++) {
      const connections = 1 + Math.floor(Math.random() * 3);
      for (let c = 0; c < connections; c++) {
        const j = Math.floor(Math.random() * nodes.length);
        if (j !== i) edges.push({ from: i, to: j });
      }
    }
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    W = canvas.width = rect.width;
    H = canvas.height = rect.height;
    createNodes();
  }

  function drawGraph() {
    ctx.clearRect(0, 0, W, H);

    // Update physics
    nodes.forEach(n => {
      n.pulse += 0.02;
      n.x += n.vx;
      n.y += n.vy;

      // Bounce off walls
      if (n.x < n.r + 10 || n.x > W - n.r - 10) n.vx *= -1;
      if (n.y < n.r + 10 || n.y > H - n.r - 10) n.vy *= -1;

      // Check hover
      const dx = n.x - mouse.x;
      const dy = n.y - mouse.y;
      n.hovered = Math.sqrt(dx * dx + dy * dy) < n.r + 5;
    });

    // Draw edges
    edges.forEach(e => {
      const a = nodes[e.from];
      const b = nodes[e.to];
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 300) return;

      const alpha = (1 - dist / 300) * 0.3;
      const gradient = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      gradient.addColorStop(0, COLORS[a.type] + Math.floor(alpha * 255).toString(16).padStart(2, '0'));
      gradient.addColorStop(1, COLORS[b.type] + Math.floor(alpha * 255).toString(16).padStart(2, '0'));

      ctx.beginPath();
      ctx.strokeStyle = gradient;
      ctx.lineWidth = (a.hovered || b.hovered) ? 1.5 : 0.7;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });

    // Draw nodes
    nodes.forEach(n => {
      const color = COLORS[n.type];
      const pulseMod = Math.sin(n.pulse) * 0.3;
      const radius = n.r + (n.hovered ? 4 : 0);

      // Glow
      const grd = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, radius * 3);
      grd.addColorStop(0, color + '40');
      grd.addColorStop(1, color + '00');
      ctx.beginPath();
      ctx.arc(n.x, n.y, radius * (2 + pulseMod), 0, Math.PI * 2);
      ctx.fillStyle = grd;
      ctx.fill();

      // Node circle
      ctx.beginPath();
      ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color + 'cc';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Label on hover
      if (n.hovered) {
        ctx.font = '600 10px Inter, sans-serif';
        ctx.fillStyle = '#f0f6ff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(n.label).width;
        const pad = 6;
        // Label background
        ctx.fillStyle = 'rgba(2,11,24,0.9)';
        ctx.beginPath();
        roundRect(ctx, n.x - tw / 2 - pad, n.y - radius - 26, tw + pad * 2, 18, 4);
        ctx.fill();
        ctx.strokeStyle = color + '80';
        ctx.lineWidth = 1;
        ctx.stroke();
        // Label text
        ctx.fillStyle = '#f0f6ff';
        ctx.font = '600 10px Inter, sans-serif';
        ctx.fillText(n.label, n.x, n.y - radius - 17);
      }
    });

    animId = requestAnimationFrame(drawGraph);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  });
  canvas.addEventListener('mouseleave', () => { mouse.x = -999; mouse.y = -999; });

  // Observe when in view
  const graphObserver = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      resize();
      drawGraph();
      graphObserver.disconnect();
    }
  }, { threshold: 0.1 });
  graphObserver.observe(canvas);

  window.addEventListener('resize', () => {
    cancelAnimationFrame(animId);
    resize();
    drawGraph();
  });
})();

// ============================================================
// 7. WORKFLOW STEP ANIMATION — Active Step Cycling
// ============================================================
(function initWorkflowAnimation() {
  const steps = document.querySelectorAll('.workflow-step');
  if (!steps.length) return;
  let current = 4; // start at 'Validation'
  let intervalId;

  function cycle() {
    steps.forEach(s => s.classList.remove('active'));
    steps[current].classList.add('active');
    current = (current + 1) % steps.length;
  }

  // Start when in view
  const wfObserver = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      intervalId = setInterval(cycle, 1500);
    } else {
      clearInterval(intervalId);
    }
  }, { threshold: 0.3 });

  const wfContainer = document.querySelector('.workflow-container');
  if (wfContainer) wfObserver.observe(wfContainer);
})();

// ============================================================
// 8. DEMO FORM — Submit Handler
// ============================================================
function handleSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('submit-btn');
  const form = e.target;
  const success = document.getElementById('formSuccess');

  btn.textContent = 'Submitting...';
  btn.disabled = true;

  setTimeout(() => {
    form.style.display = 'none';
    success.style.display = 'block';
  }, 1200);
}

// ============================================================
// 9. SMOOTH SCROLL — Nav Links
// ============================================================
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', (e) => {
    const target = document.querySelector(link.getAttribute('href'));
    if (target) {
      e.preventDefault();
      const offset = 80; // navbar height
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  });
});

// ============================================================
// 10. GLASSMORPHISM TILT — Cards
// ============================================================
(function initTilt() {
  const cards = document.querySelectorAll('.glass-card');
  cards.forEach(card => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `translateY(-4px) rotateX(${-y * 3}deg) rotateY(${x * 3}deg)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  });
})();

// ============================================================
// 11. TYPING ANIMATION — Terminal Lines
// ============================================================
(function initTypingEffect() {
  const terminals = document.querySelectorAll('.fc-example');
  terminals.forEach(terminal => {
    const lines = terminal.querySelectorAll('.ex-line');
    lines.forEach(line => {
      line.style.opacity = '0';
    });

    const termObserver = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        lines.forEach((line, i) => {
          setTimeout(() => {
            line.style.transition = 'opacity 0.4s ease';
            line.style.opacity = '1';
          }, i * 600);
        });
        termObserver.disconnect();
      }
    }, { threshold: 0.5 });

    termObserver.observe(terminal);
  });
})();

// ============================================================
// 12. AUDIT LOG — Live Feed Animation
// ============================================================
(function initAuditFeed() {
  const auditLog = document.querySelector('.audit-log');
  if (!auditLog) return;

  const newEntries = [
    { user: 'Meera Patel', action: 'Queried Knowledge Graph', time: '11:52 AM', badge: 'ok-badge', status: 'Allowed' },
    { user: 'DevOps Bot', action: 'Triggered Risk Scan', time: '12:01 PM', badge: 'ok-badge', status: 'Allowed' },
    { user: 'Guest User', action: 'Accessed restricted report', time: '12:15 PM', badge: 'deny-badge', status: 'Denied' }
  ];

  let idx = 0;
  const auditObserver = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      const feedInterval = setInterval(() => {
        if (idx >= newEntries.length) { clearInterval(feedInterval); return; }
        const entry = newEntries[idx++];
        const el = document.createElement('div');
        el.className = 'al-entry';
        el.style.opacity = '0';
        el.style.transform = 'translateX(-10px)';
        el.innerHTML = `
          <div class="al-user">${entry.user}</div>
          <div class="al-action">${entry.action}</div>
          <div class="al-time">${entry.time}</div>
          <div class="al-badge ${entry.badge}">${entry.status}</div>
        `;
        auditLog.appendChild(el);
        setTimeout(() => {
          el.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
          el.style.opacity = '1';
          el.style.transform = '';
        }, 50);
        auditLog.scrollTop = auditLog.scrollHeight;
      }, 3000);
    }
  }, { threshold: 0.3 });
  auditObserver.observe(auditLog);
})();

// ============================================================
// 13. SECTION REVEAL — Staggered Child Animations
// ============================================================
(function initSectionReveal() {
  const grids = document.querySelectorAll('.problem-grid, .features-grid, .analytics-grid, .node-types, .decisionos-flow');
  grids.forEach(grid => {
    const children = Array.from(grid.children);
    children.forEach(child => {
      child.style.opacity = '0';
      child.style.transform = 'translateY(20px)';
      child.style.transition = 'none';
    });

    const revealObserver = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        children.forEach((child, i) => {
          setTimeout(() => {
            child.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
            child.style.opacity = '1';
            child.style.transform = '';
          }, i * 80);
        });
        revealObserver.disconnect();
      }
    }, { threshold: 0.1 });
    revealObserver.observe(grid);
  });
})();

// ============================================================
// 14. COMPLIANCE CHART — Animated Bar Heights
// ============================================================
(function initChartAnimation() {
  const chartBars = document.querySelectorAll('.chart-bar');
  chartBars.forEach(bar => {
    const targetHeight = bar.style.height;
    bar.style.height = '0%';

    const chartObserver = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        bar.style.transition = 'height 1s ease';
        bar.style.height = targetHeight;
        chartObserver.disconnect();
      }
    }, { threshold: 0.3 });
    chartObserver.observe(bar);
  });
})();

// ============================================================
// 15. DOS FLOW — Sequential Highlight
// ============================================================
(function initDosFlow() {
  const dosSteps = document.querySelectorAll('.dos-step');
  if (!dosSteps.length) return;
  let curr = 0;

  const dosObserver = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      const dosInterval = setInterval(() => {
        dosSteps.forEach(s => s.querySelector('.dos-icon').style.boxShadow = '');
        const icon = dosSteps[curr].querySelector('.dos-icon');
        icon.style.boxShadow = '0 0 20px rgba(59,130,246,0.5), 0 0 40px rgba(59,130,246,0.2)';
        icon.style.borderColor = 'rgba(59,130,246,0.6)';
        curr = (curr + 1) % dosSteps.length;
      }, 1000);
      dosObserver.disconnect();
    }
  }, { threshold: 0.3 });

  const dosSection = document.querySelector('.decisionos-flow');
  if (dosSection) dosObserver.observe(dosSection);
})();

console.log('%c AI Coworker OS ', 'background: linear-gradient(135deg, #3b82f6, #a855f7); color: white; font-size: 14px; font-weight: bold; padding: 8px 16px; border-radius: 4px;');
console.log('%c No Decision Forgotten. No Task Lost. No Knowledge Lost.', 'color: #60a5fa; font-size: 11px;');
