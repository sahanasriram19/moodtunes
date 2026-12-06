// wrapped.js — "your year, wrapped" (wrapped.html)
// story slides built from your per-day logs: totals, your main mood, how your moods moved
// month by month, top song / songs / artist, when you listen, streak and busiest day, a
// note you wrote, a listener type, and a card you can save as a picture.
// tap the right side (or →) for the next slide, the left side (or ←) to go back, hold to pause.
// nothing here talks to the server except one GET /logs/perday (the same call the stats page makes).

(function() {

if (typeof getToken === 'function' && !getToken()) { location.replace('login.html'); return; }

var MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
var DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
var BUCKETS = ['morning', 'afternoon', 'evening', 'late at night'];
var BUCKET_PHRASE = { 'morning': 'in the morning', 'afternoon': 'in the afternoon', 'evening': 'in the evening', 'late at night': 'late at night' };
var SLIDE_MS = 7000;

var card = document.getElementById('wr-card');
var stage = document.getElementById('wr-stage');
var barsEl = document.getElementById('wr-bars');
var loadEl = document.getElementById('wr-load');
var pauseBtn = document.getElementById('wr-pause');
var esc = (window.MoodFX && MoodFX.esc) || function(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

var allLogs = [], years = [], year = null, sum = null, slides = [], idx = 0;
var autoplay = !reduce, holding = false;

// ── small helpers ──────────────────────────────────────
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function parseUTC(s) {
    if (!s) return null;
    s = String(s);
    var t = new Date(s.replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? '' : 'Z'));
    return isNaN(t) ? null : t;
}
function dayOf(log) {
    if (log.log_date) return String(log.log_date).slice(0, 10);
    var t = parseUTC(log.last_logged);
    return t ? t.getFullYear() + '-' + pad2(t.getMonth() + 1) + '-' + pad2(t.getDate()) : null;
}
function plays(log) { return Math.max(1, Number(log.play_count) || 0); }
function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
function bucketOf(h) { return h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'afternoon' : h >= 18 && h < 22 ? 'evening' : 'late at night'; }
function dayLabel(key) {
    var d = new Date(key + 'T12:00:00');
    return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3);
}
function dayNum(key) { return Math.round(new Date(key + 'T12:00:00').getTime() / 86400000); }
function moodColor(m) { return m ? MoodFX.color(m) : '#b471ff'; }
function top(map) {   // the key with the biggest value (ties: alphabetical)
    return Object.keys(map).sort(function(a, b) { return map[b] - map[a] || a.localeCompare(b); })[0];
}
function toast(text) {
    var t = document.createElement('div');
    t.className = 'wr-toast';
    t.textContent = text;
    card.appendChild(t);
    setTimeout(function() { t.remove(); }, 2400);
}

// ── everything the slides show, for one year ───────────
function summarise(y) {
    var logs = allLogs.filter(function(l) { var d = dayOf(l); return d && d.slice(0, 4) === String(y); });
    var s = { year: y, logs: logs, total: 0, moodPlays: {}, songs: {}, artists: {}, days: {}, months: [], times: { 'morning': 0, 'afternoon': 0, 'evening': 0, 'late at night': 0 }, perDay: {}, notes: [], songMood: {} };
    for (var m = 0; m < 12; m++) s.months.push({ plays: 0, moods: {} });

    logs.forEach(function(l) {
        var n = plays(l), d = dayOf(l), mi = Number(d.slice(5, 7)) - 1;
        s.total += n;
        s.days[d] = true;
        s.perDay[d] = (s.perDay[d] || 0) + n;
        s.moodPlays[l.mood] = (s.moodPlays[l.mood] || 0) + n;
        s.months[mi].plays += n;
        s.months[mi].moods[l.mood] = (s.months[mi].moods[l.mood] || 0) + n;
        var id = l.song_id || (l.title + '|' + l.artist);
        var song = s.songs[id] || (s.songs[id] = { title: l.title, artist: l.artist, art: l.album_art, plays: 0, moods: {}, first: d });
        song.plays += n;
        song.moods[l.mood] = (song.moods[l.mood] || 0) + n;
        if (d < song.first) song.first = d;
        if (!song.art && l.album_art) song.art = l.album_art;
        var a = s.artists[l.artist] || (s.artists[l.artist] = { name: l.artist, plays: 0, songs: {}, moods: {}, art: l.album_art });
        a.plays += n; a.songs[id] = true; a.moods[l.mood] = (a.moods[l.mood] || 0) + n;
        var t = parseUTC(l.last_logged);
        if (t) s.times[bucketOf(t.getHours())] += n;
        if (l.note && String(l.note).trim()) s.notes.push({ text: String(l.note).trim(), title: l.title, artist: l.artist, day: d, mood: l.mood });
    });

    s.moodList = Object.keys(s.moodPlays).map(function(m) { return { mood: m, plays: s.moodPlays[m] }; })
        .sort(function(a, b) { return b.plays - a.plays || a.mood.localeCompare(b.mood); });
    s.songList = Object.keys(s.songs).map(function(k) { var o = s.songs[k]; o.mood = top(o.moods); return o; })
        .sort(function(a, b) { return b.plays - a.plays || a.title.localeCompare(b.title); });
    s.artistList = Object.keys(s.artists).map(function(k) { var o = s.artists[k]; o.count = Object.keys(o.songs).length; o.mood = top(o.moods); return o; })
        .sort(function(a, b) { return b.plays - a.plays || b.count - a.count || a.name.localeCompare(b.name); });
    s.uniqueSongs = s.songList.length;
    s.dayCount = Object.keys(s.days).length;
    s.topMood = s.moodList[0] ? s.moodList[0].mood : null;
    s.peak = top(s.times);
    if (!s.times[s.peak]) s.peak = null;
    s.busiest = (function() { var k = top(s.perDay); return k ? { day: k, plays: s.perDay[k] } : null; })();

    // longest run of days in a row
    var keys = Object.keys(s.days).sort(), best = { len: 0, start: null, end: null }, run = 0, start = null;
    keys.forEach(function(k, i) {
        if (i && dayNum(k) - dayNum(keys[i - 1]) === 1) run++;
        else { run = 1; start = k; }
        if (run > best.len) best = { len: run, start: start, end: k };
    });
    s.streak = best;

    // a note to quote: the longest one that still fits on a slide (the most thought-out)
    s.note = s.notes.filter(function(n) { return n.text.length <= 150; })
        .sort(function(a, b) { return b.text.length - a.text.length; })[0] || null;

    s.firstDay = keys[0] || null;
    s.person = personality(s);
    return s;
}

// a listener type, from the first rule that clearly fits
function personality(s) {
    var plain = s.total, songs = s.uniqueSongs || 1, loop = plain / songs;
    var share = function(b) { return pct(s.times[b], plain); };
    var topShare = s.moodList[0] ? pct(s.moodList[0].plays, plain) : 0;
    var out = null;
    function pick(title, line, facts) { if (!out) out = { title: title, line: line, facts: facts.filter(Boolean) }; }
    var moodsUsed = s.moodList.length;

    if (s.streak.len >= 21) pick('the streaker', 'you showed up day after day. the habit is the whole point.', [plural(s.streak.len, 'day', 'days') + ' in a row', plural(s.dayCount, 'day', 'days') + ' logged']);
    if (share('late at night') >= 40) pick('the night owl', 'the best songs find you after dark.', [share('late at night') + '% of plays late at night', s.topMood && 'mostly ' + s.topMood]);
    if (share('morning') >= 40) pick('the early bird', 'you start the day with a soundtrack.', [share('morning') + '% of plays in the morning', s.topMood && 'mostly ' + s.topMood]);
    if (moodsUsed >= 6 && topShare <= 35) pick('the mood chameleon', 'one playlist could never hold you.', [plural(moodsUsed, 'mood', 'moods') + ' this year', 'no mood above ' + topShare + '%']);
    if (loop >= 2.5 && plain >= 10) pick('the loyalist', 'when you love a song, you really love it.', ['each song played ~' + (Math.round(loop * 10) / 10) + ' times', s.songList[0] && s.songList[0].title]);
    if (s.uniqueSongs >= 60 && loop < 1.6) pick('the explorer', 'always on the hunt for the next song.', [plural(s.uniqueSongs, 'different song', 'different songs'), plural(s.artistList.length, 'artist', 'artists')]);
    if (topShare >= 50 && s.topMood) pick('the ' + s.topMood + ' soul', s.topMood + ' is a big part of who you are in music.', [topShare + '% ' + s.topMood, plural(s.dayCount, 'day', 'days') + ' logged']);
    pick('the daily listener', 'music is part of your every day.', [plural(s.dayCount, 'day', 'days') + ' logged', plural(s.total, 'play', 'plays')]);
    return out;
}

// ── slides ─────────────────────────────────────────────
function cover(song, cls) {
    if (song && song.art) return '<img class="wr-cover ' + (cls || '') + '" src="' + esc(song.art) + '" alt="" crossorigin="anonymous" onerror="this.outerHTML=\'<div class=&quot;wr-cover ph&quot;>♪</div>\'">';
    return '<div class="wr-cover ph">♪</div>';
}
function thumb(song) {
    if (song && song.art) return '<img src="' + esc(song.art) + '" alt="" crossorigin="anonymous" onerror="this.outerHTML=\'<div class=&quot;ph&quot;>♪</div>\'">';
    return '<div class="ph">♪</div>';
}
function moodWord(m) { return '<h2 class="wr-huge' + (m.length > 7 ? ' long' : '') + '" style="color:' + moodColor(m) + '">' + esc(m) + '</h2>'; }

function buildSlides(s) {
    var list = [], now = new Date();
    var topMoodColor = moodColor(s.topMood);
    var inProgress = Number(s.year) === now.getFullYear() && now.getMonth() < 11;

    list.push({ color: topMoodColor, ms: 5000, html:
        '<section class="wr-slide center">' +
            '<p class="wr-eyebrow">' + (inProgress ? 'your year so far' : 'your year in songs') + '</p>' +
            '<h1 class="wr-year">' + s.year + '</h1>' +
            '<p class="wr-big">wrapped</p>' +
            '<p class="wr-hint">tap to begin</p>' +
        '</section>' });

    list.push({ color: topMoodColor, html:
        '<section class="wr-slide">' +
            '<p class="wr-eyebrow">this year you logged</p>' +
            '<div class="wr-stats">' +
                '<div class="wr-stat"><b data-count="' + s.total + '">0</b><span>' + (s.total === 1 ? 'play' : 'plays') + '</span></div>' +
                '<div class="wr-stat"><b data-count="' + s.uniqueSongs + '">0</b><span>' + (s.uniqueSongs === 1 ? 'different song' : 'different songs') + '</span></div>' +
                '<div class="wr-stat"><b data-count="' + s.dayCount + '">0</b><span>' + (s.dayCount === 1 ? 'day' : 'days') + ' of music</span></div>' +
            '</div>' +
            '<p class="wr-text wr-dim">that’s about ' + (Math.round(s.total / Math.max(1, s.dayCount) * 10) / 10) + ' plays on each day you logged.</p>' +
        '</section>' });

    if (s.topMood) {
        var tm = s.moodList[0];
        list.push({ color: topMoodColor, html:
            '<section class="wr-slide">' +
                '<p class="wr-eyebrow">your year felt mostly</p>' +
                '<div class="wr-moodicon" style="--c:' + topMoodColor + '">' + MoodFX.icon(MoodFX.moodIcon(s.topMood)) + '</div>' +
                moodWord(s.topMood) +
                '<p class="wr-text"><b>' + pct(tm.plays, s.total) + '%</b> of your plays.</p>' +
                '<div class="wr-split">' + s.moodList.map(function(m) { return '<i style="background:' + moodColor(m.mood) + ';width:' + (m.plays / s.total * 100) + '%"></i>'; }).join('') + '</div>' +
                '<div class="wr-legend">' + s.moodList.slice(0, 5).map(function(m) { return '<span style="--mc:' + moodColor(m.mood) + '">' + esc(m.mood) + ' ' + pct(m.plays, s.total) + '%</span>'; }).join('') + '</div>' +
            '</section>' });
    }

    // how your mood moved through the year
    var active = s.months.map(function(m, i) { return m.plays ? i : -1; }).filter(function(i) { return i >= 0; });
    if (active.length >= 2) {
        var maxM = Math.max.apply(null, s.months.map(function(m) { return m.plays; })) || 1;
        var busyM = s.months.reduce(function(b, m, i) { return m.plays > s.months[b].plays ? i : b; }, 0);
        var first = top(s.months[active[0]].moods), last = top(s.months[active[active.length - 1]].moods);
        var arc = first !== last
            ? 'you went from <b style="color:' + moodColor(first) + '">' + esc(first) + '</b> in ' + MONTHS[active[0]] + ' to <b style="color:' + moodColor(last) + '">' + esc(last) + '</b> in ' + MONTHS[active[active.length - 1]] + '.'
            : 'it was <b style="color:' + moodColor(first) + '">' + esc(first) + '</b> from ' + MONTHS[active[0]] + ' to ' + MONTHS[active[active.length - 1]] + '.';
        list.push({ color: moodColor(top(s.months[busyM].moods)), html:
            '<section class="wr-slide">' +
                '<p class="wr-eyebrow">how your year moved</p>' +
                '<h2 class="wr-big">' + MONTHS[busyM] + ' was your loudest month.</h2>' +
                '<div class="wr-months">' + s.months.map(function(m, i) {
                    var mood = m.plays ? top(m.moods) : null;
                    return '<div class="wr-month' + (mood ? '' : ' empty') + '" style="--k:' + i + ';' + (mood ? '--mc:' + moodColor(mood) + ';--h:' + Math.max(8, m.plays / maxM * 100) + '%' : '--h:3%') + '"><i></i><em>' + MONTHS[i][0] + '</em></div>';
                }).join('') + '</div>' +
                '<p class="wr-text">' + arc + '</p>' +
            '</section>' });
    }

    var t1 = s.songList[0];
    if (t1) {
        list.push({ color: moodColor(t1.mood), html:
            '<section class="wr-slide center">' +
                '<p class="wr-eyebrow">your song of ' + s.year + '</p>' +
                cover(t1) +
                '<h2 class="wr-songname">' + esc(t1.title) + '</h2>' +
                '<p class="wr-songartist">' + esc(t1.artist) + '</p>' +
                '<span class="wr-pill">' + plural(t1.plays, 'play', 'plays') + ' · first logged ' + dayLabel(t1.first) + '</span>' +
            '</section>' });
    }

    if (s.songList.length >= 3) {
        list.push({ color: moodColor(s.songList[1].mood), html:
            '<section class="wr-slide">' +
                '<p class="wr-eyebrow">on repeat</p>' +
                '<h2 class="wr-big">your top ' + Math.min(5, s.songList.length) + ' songs</h2>' +
                '<ol class="wr-list">' + s.songList.slice(0, 5).map(function(x, i) {
                    return '<li style="--k:' + i + '"><span class="rank">' + (i + 1) + '</span>' + thumb(x) + '<div class="t"><b>' + esc(x.title) + '</b><span>' + esc(x.artist) + '</span></div><span class="n">' + x.plays + '×</span></li>';
                }).join('') + '</ol>' +
            '</section>' });
    }

    var a1 = s.artistList[0];
    if (a1 && s.artistList.length >= 2) {
        list.push({ color: moodColor(a1.mood), html:
            '<section class="wr-slide">' +
                '<p class="wr-eyebrow">you kept coming back to</p>' +
                '<h2 class="wr-huge ' + (a1.name.length > 9 ? 'long' : '') + '">' + esc(a1.name) + '</h2>' +
                '<p class="wr-text"><b>' + plural(a1.plays, 'play', 'plays') + '</b> across ' + plural(a1.count, 'song', 'songs') + '.</p>' +
                (s.artistList.length > 1 ? '<ol class="wr-list artists">' + s.artistList.slice(1, 5).map(function(x, i) {
                    return '<li style="--k:' + i + '"><span class="rank">' + (i + 2) + '</span><div class="t"><b>' + esc(x.name) + '</b></div><span class="n">' + plural(x.plays, 'play', 'plays') + '</span></li>';
                }).join('') + '</ol>' : '') +
            '</section>' });
    }

    if (s.peak) {
        var maxT = Math.max.apply(null, BUCKETS.map(function(b) { return s.times[b]; })) || 1;
        list.push({ color: topMoodColor, html:
            '<section class="wr-slide">' +
                '<p class="wr-eyebrow">you listen most</p>' +
                '<div class="wr-timeicon">' + MoodFX.icon(s.peak === 'late at night' ? 'moon' : 'sun') + '</div>' +
                '<h2 class="wr-big" style="font-size:12cqw">' + BUCKET_PHRASE[s.peak] + '</h2>' +
                '<p class="wr-text"><b>' + pct(s.times[s.peak], s.total) + '%</b> of your plays.</p>' +
                '<div class="wr-tod">' + BUCKETS.map(function(b, i) {
                    return '<div class="' + (b === s.peak ? 'top' : '') + '"><i style="--k:' + i + ';--h:' + Math.max(6, s.times[b] / maxT * 100) + '%"></i><em>' + b.replace('late at night', 'late<br>night') + '</em></div>';
                }).join('') + '</div>' +
            '</section>' });
    }

    if (s.streak.len >= 2 || s.busiest) {
        list.push({ color: '#ffb98f', html:
            '<section class="wr-slide">' +
                '<p class="wr-eyebrow">your rhythm</p>' +
                (s.streak.len >= 2 ? '<div class="wr-block"><p class="k">longest streak</p><p class="v" data-count="' + s.streak.len + '">0</p><p class="s">days in a row, ' + dayLabel(s.streak.start) + ' to ' + dayLabel(s.streak.end) + '</p></div>' : '') +
                (s.busiest ? '<div class="wr-block"><p class="k">busiest day</p><p class="v" style="font-size:9.5cqw">' + dayLabel(s.busiest.day) + '</p><p class="s">' + plural(s.busiest.plays, 'play', 'plays') + ' in one day</p></div>' : '') +
            '</section>' });
    }

    if (s.notes.length) {
        list.push({ color: topMoodColor, ms: 8500, html:
            '<section class="wr-slide">' +
                '<p class="wr-eyebrow">you wrote <b data-count="' + s.notes.length + '">0</b> ' + (s.notes.length === 1 ? 'note' : 'notes') + ' this year</p>' +
                (s.note ? '<div class="wr-quote">' + esc(s.note.text) + '<small>' + esc(s.note.title) + ' · ' + esc(s.note.artist) + ' · ' + dayLabel(s.note.day) + '</small></div>' : '') +
                '<p class="wr-text wr-dim">future you will be glad you wrote them down.</p>' +
            '</section>' });
    }

    list.push({ color: topMoodColor, html:
        '<section class="wr-slide">' +
            '<p class="wr-eyebrow">which makes you</p>' +
            '<h2 class="wr-huge ' + (s.person.title.length > 13 ? 'long' : '') + '" style="font-size:' + (s.person.title.length > 13 ? '12.5cqw' : '15cqw') + '">' + esc(s.person.title) + '</h2>' +
            '<p class="wr-text">' + esc(s.person.line) + '</p>' +
            '<div class="wr-chips">' + s.person.facts.map(function(f) { return '<span>' + esc(f) + '</span>'; }).join('') + '</div>' +
        '</section>' });

    // the card you can keep
    list.push({ color: topMoodColor, last: true, html:
        '<section class="wr-slide sum">' +
            '<p class="wr-eyebrow">that’s your ' + s.year + '</p>' +
            '<div class="wr-sumcard">' +
                '<h3 style="color:' + topMoodColor + '">' + esc(s.topMood || s.person.title) + '</h3>' +
                '<div class="wr-sumrow"><span>plays · songs · days</span><b>' + s.total + ' · ' + s.uniqueSongs + ' · ' + s.dayCount + '</b></div>' +
                (a1 ? '<div class="wr-sumrow"><span>top artist</span><b>' + esc(a1.name) + '</b></div>' : '') +
                '<div class="wr-sumrow"><span>you are</span><b>' + esc(s.person.title) + '</b></div>' +
                '<ol class="wr-sumsongs">' + s.songList.slice(0, 5).map(function(x, i) { return '<li><span>' + (i + 1) + '</span><b>' + esc(x.title) + '</b></li>'; }).join('') + '</ol>' +
            '</div>' +
            '<div class="wr-actions">' +
                '<button type="button" class="wr-btn" id="wr-save">save image</button>' +
                '<button type="button" class="wr-btn ghost" id="wr-replay">watch again</button>' +
            '</div>' +
            (years.length > 1 ? '<div class="wr-years">' + years.map(function(y) { return '<button type="button" data-year="' + y + '" class="' + (String(y) === String(s.year) ? 'on' : '') + '">' + y + '</button>'; }).join('') + '</div>' : '') +
        '</section>' });

    return list;
}

// ── showing a slide ────────────────────────────────────
function buildBars() {
    barsEl.innerHTML = slides.map(function() { return '<span><i></i></span>'; }).join('');
}

function countUps(root) {
    [].forEach.call(root.querySelectorAll('[data-count]'), function(el) {
        var to = Number(el.getAttribute('data-count')) || 0;
        if (reduce || to < 2) { el.textContent = to; return; }
        var t0 = performance.now(), ms = 1200;
        (function tick(now) {
            var p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
            el.textContent = Math.round(to * e);
            if (p < 1 && el.isConnected) requestAnimationFrame(tick); else el.textContent = to;
        })(t0);
    });
}

function go(i) {
    if (!slides.length) return;
    i = Math.max(0, Math.min(slides.length - 1, i));
    idx = i;
    var sl = slides[i];
    card.style.setProperty('--c', sl.color);
    card.style.setProperty('--dur', (sl.ms || SLIDE_MS) + 'ms');
    stage.innerHTML = sl.html;
    countUps(stage);
    var segs = barsEl.children;
    for (var k = 0; k < segs.length; k++) {
        var on = k === i;
        segs[k].className = k < i ? 'done' : on ? (autoplay && !sl.last ? 'active' : 'static') : '';
        if (on) { var f = segs[k].firstChild; f.style.animation = 'none'; void f.offsetWidth; f.style.animation = ''; }
    }
    pauseBtn.textContent = autoplay ? '❚❚' : '▶';
    pauseBtn.setAttribute('aria-label', autoplay ? 'pause' : 'play');
}
function next() { if (idx < slides.length - 1) go(idx + 1); }
function prev() { go(idx - 1); }

barsEl.addEventListener('animationend', function(e) { if (e.target.parentNode.classList.contains('active')) next(); });

// ── taps, holds, swipes, keys ──────────────────────────
var down = null, holdTimer = null;
card.addEventListener('pointerdown', function(e) {
    if (e.target.closest('a, button')) return;
    down = { x: e.clientX, t: Date.now() };
    holdTimer = setTimeout(function() { holding = true; card.classList.add('hold'); }, 260);
});
function release(e, cancelled) {
    if (!down) return;
    clearTimeout(holdTimer);
    var dx = e.clientX - down.x, was = holding, quick = Date.now() - down.t < 600;
    down = null;
    holding = false;
    card.classList.remove('hold');
    if (cancelled) return;
    if (Math.abs(dx) > 60 && quick) { dx < 0 ? next() : prev(); return; }
    if (was) return;                                  // a hold only pauses
    var r = card.getBoundingClientRect();
    (e.clientX - r.left) < r.width * 0.33 ? prev() : next();
}
card.addEventListener('pointerup', function(e) { release(e, false); });
card.addEventListener('pointercancel', function(e) { release(e, true); });
card.addEventListener('contextmenu', function(e) { if (down) e.preventDefault(); });

document.getElementById('wr-prev').addEventListener('click', prev);
document.getElementById('wr-next').addEventListener('click', next);
pauseBtn.addEventListener('click', function() { autoplay = !autoplay; go(idx); });
document.addEventListener('keydown', function(e) {
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') prev();
    else if (e.key === 'Escape') location.href = 'stats.html';
});

stage.addEventListener('click', function(e) {
    var b = e.target.closest('button');
    if (!b) return;
    e.stopPropagation();
    if (b.id === 'wr-save') saveImage(b);
    else if (b.id === 'wr-replay') go(0);
    else if (b.dataset.year) setYear(b.dataset.year, true);
});
// buttons inside the slide must not count as a tap on the card
stage.addEventListener('pointerdown', function(e) { if (e.target.closest('button')) e.stopPropagation(); });
stage.addEventListener('pointerup', function(e) { if (e.target.closest('button')) e.stopPropagation(); });

// ── the picture (1080 × 1920, a story) ─────────────────
function loadImage(src) {
    return new Promise(function(resolve) {
        if (!src) return resolve(null);
        var im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = function() { resolve(im); };
        im.onerror = function() { resolve(null); };
        im.src = src;
    });
}
function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}
function fitText(ctx, text, max) {
    text = String(text);
    if (ctx.measureText(text).width <= max) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > max) text = text.slice(0, -1);
    return text + '…';
}
function toColor(c) {
    var probe = document.createElement('span');
    probe.style.color = c;
    document.body.appendChild(probe);
    var out = getComputedStyle(probe).color;
    probe.remove();
    return out;
}
function withAlpha(rgb, a) { return rgb.replace(/^rgba?\(([^)]+)\).*$/, function(_, v) { var p = v.split(',').slice(0, 3).join(','); return 'rgba(' + p + ', ' + a + ')'; }); }

function renderImage(s) {
    var W = 1080, H = 1920, P = 90;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    var F = '"DM Sans", "Segoe UI", system-ui, sans-serif';
    var mc = toColor(moodColor(s.topMood));

    ctx.fillStyle = '#140b26';
    ctx.fillRect(0, 0, W, H);
    var g = ctx.createRadialGradient(W * 0.1, 0, 60, W * 0.25, H * 0.15, W * 1.25);
    g.addColorStop(0, withAlpha(mc, 0.7));
    g.addColorStop(0.55, 'rgba(74, 37, 112, 0.4)');
    g.addColorStop(1, 'rgba(20, 11, 38, 0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var g2 = ctx.createRadialGradient(W, H, 40, W * 0.8, H * 0.9, W);
    g2.addColorStop(0, 'rgba(255, 159, 207, 0.32)');
    g2.addColorStop(1, 'rgba(255, 159, 207, 0)');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '600 36px ' + F;
    ctx.fillText('moodtunes', P, 130);
    ctx.fillStyle = '#fff';
    ctx.font = '800 220px ' + F;
    ctx.fillText(String(s.year), P - 8, 360);
    ctx.font = '700 70px ' + F;
    ctx.fillText('wrapped', P, 440);

    var y = 560;
    ctx.font = '500 38px ' + F;
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fillText('my year felt mostly', P, y);
    ctx.font = '800 150px ' + F;
    ctx.fillStyle = mc;
    ctx.fillText(fitText(ctx, s.topMood || s.person.title, W - 2 * P), P, y + 150);
    ctx.font = '500 34px ' + F;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(plural(s.total, 'play', 'plays') + '  ·  ' + plural(s.uniqueSongs, 'song', 'songs') + '  ·  ' + plural(s.dayCount, 'day', 'days'), P, y + 215);

    // split bar
    var bx = P, bw = W - 2 * P, by = y + 255;
    ctx.save(); roundRect(ctx, bx, by, bw, 22, 11); ctx.clip();
    s.moodList.forEach(function(m) { var w = bw * m.plays / s.total; ctx.fillStyle = toColor(moodColor(m.mood)); ctx.fillRect(bx, by, w + 1, 22); bx += w; });
    ctx.restore();

    y = by + 110;
    ctx.font = '700 34px ' + F;
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText('top songs', P, y);
    y += 20;
    var tops = s.songList.slice(0, 5);
    return Promise.all(tops.map(function(x) { return loadImage(x.art); })).then(function(images) {
        tops.forEach(function(x, k) {
            var size = 112, rowY = y + 24 + k * 142;
            ctx.save(); roundRect(ctx, P, rowY, size, size, 18); ctx.clip();
            if (images[k]) ctx.drawImage(images[k], P, rowY, size, size);
            else { ctx.fillStyle = 'rgba(200,176,255,0.16)'; ctx.fillRect(P, rowY, size, size); ctx.fillStyle = 'rgba(232,222,255,0.7)'; ctx.font = '52px ' + F; ctx.textAlign = 'center'; ctx.fillText('♪', P + size / 2, rowY + 78); ctx.textAlign = 'left'; }
            ctx.restore();
            var tx = P + size + 30;
            ctx.font = '500 30px ' + F;
            var label = x.plays + '×', lw = ctx.measureText(label).width;
            ctx.fillStyle = 'rgba(255,255,255,0.62)'; ctx.textAlign = 'right'; ctx.fillText(label, W - P, rowY + 52); ctx.textAlign = 'left';
            ctx.fillStyle = '#fff'; ctx.font = '700 40px ' + F;
            ctx.fillText(fitText(ctx, (k + 1) + '  ' + x.title, W - P - tx - lw - 30), tx, rowY + 52);
            ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '400 32px ' + F;
            ctx.fillText(fitText(ctx, x.artist, W - P - tx), tx, rowY + 94);
        });
        y = y + 24 + tops.length * 142 + 36;
        ctx.font = '500 36px ' + F;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        var a = s.artistList[0];
        if (a) { ctx.fillText(fitText(ctx, 'top artist: ' + a.name, W - 2 * P), P, y); y += 58; }
        ctx.fillText('i’m ' + s.person.title, P, y);
        ctx.font = '500 30px ' + F;
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillText('made with moodtunes', P, H - 64);
        return new Promise(function(resolve) { cv.toBlob(resolve, 'image/png'); });
    });
}

function saveImage(btn) {
    if (!sum || btn.disabled) return;
    var label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'making your image…';
    var ready = document.fonts && document.fonts.load ? document.fonts.load('800 40px "DM Sans"').catch(function() {}) : Promise.resolve();
    ready.then(function() { return renderImage(sum); }).then(function(blob) {
        btn.disabled = false; btn.textContent = label;
        if (!blob) return toast('couldn’t make the image, try again');
        var name = 'moodtunes-' + sum.year + '-wrapped.png';
        var file = window.File ? new File([blob], name, { type: 'image/png' }) : null;
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
            return navigator.share({ files: [file], title: 'my ' + sum.year + ' on moodtunes' }).catch(function() {});
        }
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(function() { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
        toast('saved your ' + sum.year + ' wrapped');
    }).catch(function() { btn.disabled = false; btn.textContent = label; toast('couldn’t make the image, try again'); });
}

// ── starting up ────────────────────────────────────────
function message(title, text, linkText, href) {
    loadEl.hidden = false;
    loadEl.innerHTML = '<div><h2 class="wr-big" style="margin-bottom:12px">' + esc(title) + '</h2><p class="wr-text">' + esc(text) + '</p>' +
        (href ? '<p class="wr-text" style="margin-top:18px"><a class="wr-link" href="' + href + '">' + esc(linkText) + '</a></p>' : '') + '</div>';
}

function setYear(y, start) {
    year = String(y);
    sum = summarise(year);
    if (!sum.total) { message('nothing logged in ' + year, 'log a few songs and come back.', 'back to stats', 'stats.html'); return; }
    loadEl.hidden = true;
    slides = buildSlides(sum);
    buildBars();
    go(0);
    try { history.replaceState(null, '', 'wrapped.html?year=' + year); } catch (e) {}
}

function start() {
    apiCall('/logs/perday', 'GET', null, function(err, res) {
        if (err || !res || res.status !== 200 || !Array.isArray(res.data)) {
            return message('couldn’t load your year', 'check your connection and try again.', 'try again', 'wrapped.html');
        }
        allLogs = res.data;
        var seen = {};
        allLogs.forEach(function(l) { var d = dayOf(l); if (d) seen[d.slice(0, 4)] = true; });
        years = Object.keys(seen).sort();
        if (!years.length) return message('nothing to wrap yet', 'log a few songs and your year will show up here.', 'back to journal', 'index.html');
        var asked = new URLSearchParams(location.search).get('year');
        var pick = asked && seen[asked] ? asked : seen[String(new Date().getFullYear())] ? String(new Date().getFullYear()) : years[years.length - 1];
        setYear(pick);
    });
}

window.MoodWrapped = { _summarise: summarise, _render: renderImage, _setLogs: function(l) { allLogs = l; } };
start();

})();