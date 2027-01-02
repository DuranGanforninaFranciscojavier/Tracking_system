const CACHE_NAME = 'tracking-system-v4-0-1-next';
const FONT_ORIGINS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './css/tokens.css',
  './css/layout.css',
  './css/components.css',
  './css/controls.css',
  './css/views.css',
  './css/views-extra.css',
  './css/tasks.css',
  './css/live-block.css',
  './js/main.js',
  './js/schema.js',
  './js/projections.js',
  './js/migrate.js',
  './js/rebuild.js',
  './js/store-io.js',
  './js/store.js',
  './js/task-gate.js',
  './js/sync.js',
  './js/utils/time.js',
  './js/utils/day-slots.js',
  './js/utils/span-milestones.js',
  './js/utils/curves.js',
  './js/utils/task-fields.js',
  './js/utils/tasks.js',
  './js/utils/calibration.js',
  './js/utils/oracle-clock.js',
  './js/utils/oracle-layer1.js',
  './js/utils/oracle-layer2.js',
  './js/utils/oracle-layer3.js',
  './js/utils/oracle-layer4-inputs.js',
  './js/utils/oracle-layer4.js',
  './js/utils/habits-day.js',
  './js/utils/episodes.js',
  './js/utils/block-container.js',
  './js/utils/leisure-provider.js',
  './js/utils/block-policies.js',
  './js/utils/live-block-state.js',
  './js/utils/live-block-deviations.js',
  './js/utils/live-block-close.js',
  './js/utils/scheduler.js',
  './js/catalogs/axes-tags.js',
  './js/catalogs/config-files.js',
  './js/catalogs/habits.js',
  './js/catalogs/templates.js',
  './js/catalogs/task-views.js',
  './js/ui/dom.js',
  './js/ui/view-help.js',
  './js/ui/compact-picker.js',
  './js/ui/drive-panel.js',
  './js/ui/float-slider.js',
  './js/ui/nonlinear-slider.js',
  './js/ui/dual-range.js',
  './js/ui/header-bar.js',
  './js/ui/sleep-panel.js',
  './js/ui/checkin-timer.js',
  './js/ui/checkins-panel.js',
  './js/ui/thermal-pulse.js',
  './js/ui/task-item.js',
  './js/ui/block-deviations.js',
  './js/ui/block-close-modal.js',
  './js/ui/live-block-context.js',
  './js/ui/live-block-card.js',
  './js/ui/live-console.js',
  './js/ui/action-block-list.js',
  './js/ui/task-row.js',
  './js/ui/steps-editor.js',
  './js/ui/task-editor.js',
  './js/ui/task-views-nav.js',
  './js/ui/task-explorer.js',
  './js/ui/task-list-renderer.js',
  './js/ui/tasks-habits-panel.js',
  './js/ui/planning-panel.js',
  './js/ui/span-block-layers.js',
  './js/ui/block-card-layers.js',
  './js/ui/block-card.js',
  './js/ui/emotion-editor.js',
  './js/ui/habits-config.js',
  './js/ui/inspector-panel.js',
  './js/views/live.js',
  './js/views/timeline.js',
  './js/views/emocional.js',
  './js/views/ficha.js',
  './js/views/ajustes.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  if (FONT_ORIGINS.includes(url.origin)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          const network = fetch(event.request)
            .then((res) => {
              if (res && (res.status === 200 || res.type === 'opaque')) {
                cache.put(event.request, res.clone());
              }
              return res;
            })
            .catch(() => cached);
          return cached || network;
        })
      )
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
