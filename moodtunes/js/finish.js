// finish.js — gives each song card a soft glow in its album art's main colour.
// only reads the picture (a tiny 24×24 copy). if the picture can't be read, the card keeps its normal look.
(function() {
    var cache = {};   // src -> colour (or '' when it couldn't be read)

    function dominant(img) {
        var size = 24, cv = document.createElement('canvas');
        cv.width = cv.height = size;
        var ctx = cv.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, size, size);
        var px = ctx.getImageData(0, 0, size, size).data, r = 0, g = 0, b = 0, wsum = 0;
        for (var i = 0; i < px.length; i += 4) {
            var R = px[i], G = px[i + 1], B = px[i + 2], max = Math.max(R, G, B), min = Math.min(R, G, B);
            var sat = max ? (max - min) / max : 0, light = (max + min) / 510;
            var w = sat * sat * (1 - Math.abs(light - 0.55)) + 0.01;       // favour vivid, mid-bright pixels
            r += R * w; g += G * w; b += B * w; wsum += w;
        }
        return 'rgb(' + Math.round(r / wsum) + ',' + Math.round(g / wsum) + ',' + Math.round(b / wsum) + ')';
    }

    function tint(card) {
        var img = card.querySelector('img.song-art, .song-art img, img');
        if (!img || !img.getAttribute('src') || card.dataset.tinted === img.getAttribute('src')) return;
        var src = img.getAttribute('src');
        card.dataset.tinted = src;
        function apply(c) { if (c && card.dataset.tinted === src) card.style.setProperty('--art', c); }
        if (src in cache) return apply(cache[src]);
        var probe = new Image();
        probe.crossOrigin = 'anonymous';
        probe.onload = function() { try { cache[src] = dominant(probe); } catch (e) { cache[src] = ''; } apply(cache[src]); };
        probe.onerror = function() { cache[src] = ''; };
        probe.src = src;
    }

    var queued = false;
    function scan() {
        queued = false;
        [].forEach.call(document.querySelectorAll('.log-card'), tint);
    }
    function schedule() { if (!queued) { queued = true; setTimeout(scan, 60); } }

    // ── numbers in the "40 plays of 12 songs…" sentences count up once ──
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function countUp(el) {
        if (el.dataset.counted) return;
        el.dataset.counted = '1';
        var to = parseInt(el.textContent, 10);
        if (reduce || !(to > 1)) return;
        var t0 = performance.now(), ms = 900;
        el.textContent = '0';
        (function tick(now) {
            var p = Math.min(1, (now - t0) / ms);
            el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
            if (p < 1 && el.isConnected) requestAnimationFrame(tick); else el.textContent = to;
        })(t0);
    }

    // ── mark the graph lines so the stylesheet can draw them in ──
    function drawLines() {
        [].forEach.call(document.querySelectorAll('.stats-graph polyline:not([data-draw])'), function(l) {
            l.setAttribute('pathLength', '1');
            l.setAttribute('data-draw', '');
        });
    }

    function sweep() {
        [].forEach.call(document.querySelectorAll('.ss-num'), countUp);
        drawLines();
    }

    new MutationObserver(function() { schedule(); sweep(); }).observe(document.body, { childList: true, subtree: true });
    schedule();
    sweep();
})();