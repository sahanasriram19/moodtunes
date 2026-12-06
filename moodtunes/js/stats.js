// stats.js
requireAuth();

var MOOD_COLORS = {
    happy: '#f2c84b', sad: '#378add', hype: '#b07a50',
    heartbreak: '#d4537e', nostalgic: '#7f77dd', focused: '#1D9E75', chill: '#888780'
};

// built-in moods use MOOD_COLORS; custom moods use their own colour (see MoodFX.color)
function getMoodColor(mood) {
    return MOOD_COLORS[mood] || MoodFX.color(mood);
}

function getPeakTime(tod) {
    var times = { morning: tod.morning || 0, afternoon: tod.afternoon || 0, evening: tod.evening || 0, 'late night': tod.late_night || 0 };
    return Object.keys(times).reduce(function(a, b) { return times[a] > times[b] ? a : b; });
}

// "248 plays of 97 songs over 31 days, mostly ● nostalgic."
function plural(n, one, many) { return n === 1 ? one : many; }
function statsSentence(stats, moods) {
    var plays = Number(stats.total_plays) || 0, songs = Number(stats.unique_songs) || 0, days = Number(stats.days_active) || 0;
    var num = function(n) { return '<span class="ss-num">' + n + '</span>'; };
    var top = moods.length > 0 ? moods[0].mood : null;
    if (!plays && !songs) return '<p class="stats-sentence">nothing logged yet. pick a mood in your journal and play something.</p>';
    return '<p class="stats-sentence">' +
        num(plays) + ' ' + plural(plays, 'play', 'plays') + ' of ' + num(songs) + ' ' + plural(songs, 'song', 'songs') +
        ' over ' + num(days) + ' ' + plural(days, 'day', 'days') +
        (top ? ', mostly <span class="ss-mood" style="--mc:' + getMoodColor(top) + '">' + MoodFX.esc(top) + '</span>' : '') + '.' +
    '</p>';
}

function render(data) {
    var stats = data.stats || {};
    var moods = data.moods || [];
    var topSongs = data.topSongs || [];
    var tod = data.timeOfDay || {};
    var flashback = data.flashback || [];

    var maxMoodPlays = moods.length > 0 ? moods[0].total_plays : 1;
    var maxTime = Math.max(tod.morning || 0, tod.afternoon || 0, tod.evening || 0, tod.late_night || 0) || 1;
    var peakTime = getPeakTime(tod);

    var html = '<div class="stats-layout">';

    // summary
    // the monthly recap opens from this button (it only opens by itself on the 1st)
    var hasPlays = (Number(stats.total_plays) || 0) > 0 || (Number(stats.unique_songs) || 0) > 0;
    html += '<div class="stats-summary">' + statsSentence(stats, moods) +
        (hasPlays ? '<button type="button" id="recap-open" class="recap-open-btn" aria-haspopup="dialog">' + MoodFX.icon('sparkles') + '<span><span class="rb-long">your </span>monthly recap</span></button>' : '') +
        '</div>';

    // flashback
    if (flashback.length > 0) {
        var fbMood = flashback[0].mood;
        html += '<div class="flashback-card stats-flashback">' +
            '<div class="flashback-label">' + MoodFX.icon('calendar') + 'a month ago</div>' +
            '<div class="flashback-subtitle">you were feeling ' + MoodFX.esc(fbMood) + ' and listening to these</div>' +
            '<div class="flashback-songs">' +
            flashback.map(function(s) {
                return '<div class="flashback-song">' +
                    (s.album_art ? '<img class="flashback-art" src="' + MoodFX.esc(s.album_art) + '" alt="' 
                    + MoodFX.esc(s.title) + '" />' : '<div class="flashback-art"></div>') +
                    '<div class="flashback-title">' + MoodFX.esc(s.title) + '</div>' +
                    '<div class="flashback-plays">' + s.total_plays + ' plays</div>' +
                '</div>';
            }).join('') +
            '</div></div>';
    }

    // mood breakdown - main column
    html += '<div class="stats-card stats-moods"><div class="stats-card-title">moods</div>';
    moods.forEach(function(m) {
        var pct = Math.round((m.total_plays / maxMoodPlays) * 100);
        html += '<div class="mood-bar-row">' +
            '<div class="mood-bar-name">' + MoodFX.esc(m.mood) + '</div>' +
            '<div class="mood-bar-track"><div class="mood-bar-fill" style="width:' + pct + '%;background:' + getMoodColor(m.mood) + ';"></div></div>' +
            '<div class="mood-bar-count">' + m.total_plays + '</div>' +
        '</div>';
    });
    html += '</div>';

    // time of day - sidebar
    html += '<div class="stats-card stats-time"><div class="stats-card-title">when you listen</div>' +
        '<div class="time-bar-row"><div class="time-bar-label">morning</div><div class="time-bar-track"><div class="time-bar-fill" style="width:' 
        + Math.round(((tod.morning||0)/maxTime)*100) + '%;"></div></div></div>' +
        '<div class="time-bar-row"><div class="time-bar-label">afternoon</div><div class="time-bar-track"><div class="time-bar-fill" style="width:' 
        + Math.round(((tod.afternoon||0)/maxTime)*100) + '%;"></div></div></div>' +
        '<div class="time-bar-row"><div class="time-bar-label">evening</div><div class="time-bar-track"><div class="time-bar-fill" style="width:'
         + Math.round(((tod.evening||0)/maxTime)*100) + '%;"></div></div></div>' +
        '<div class="time-bar-row"><div class="time-bar-label">late night</div><div class="time-bar-track"><div class="time-bar-fill" style="width:' 
        + Math.round(((tod.late_night||0)/maxTime)*100) + '%;"></div></div></div>' +
        '<div style="font-size:11px;color:var(--text-muted,#9384b8);margin-top:10px;">you\'re mostly a ' + peakTime + ' listener</div>' +
    '</div>';

    // what you play while studying, commuting… (filled in once the per-day logs arrive)
    html += '<div class="stats-card stats-context" id="stats-context" hidden></div>';

    // two-week graph - full width
    // "on this day": shown on phones only (the journal page has it on tablets and laptops)
    html += '<section id="stats-otd" class="otd-card stats-otd" aria-label="on this day" hidden></section>';

    html += '<div class="stats-card stats-graph" id="mood-graph-container">' +
        '<div class="stats-card-title">the last two weeks</div>' +
        MoodFX.skeleton('block') +
    '</div>';

    // top songs - main column
    if (topSongs.length > 0) {
        html += '<div class="stats-card stats-top"><div class="stats-card-title">most played</div>';
        topSongs.forEach(function(s, i) {
            html += '<div class="top-song-row">' +
                '<div class="top-song-num">' + (i + 1) + '</div>' +
                (s.album_art ? '<img class="top-song-art" src="' + MoodFX.esc(s.album_art) + '" alt="' + MoodFX.esc(s.title) + '" />' :
                 '<div class="top-song-art"></div>') +
                '<div class="top-song-info"><div class="top-song-title">' + MoodFX.esc(s.title) + '</div><div class="top-song-artist">' 
                + MoodFX.esc(s.artist) + '</div></div>' +
                '<div class="top-song-plays">' + s.total_plays + ' plays</div>' +
            '</div>';
        });
        html += '</div>';
    }

    // mood calendar - sidebar
    html += '<div class="stats-card mood-cal stats-calendar" id="mood-calendar">' +
        '<div class="stats-card-title">your month in moods</div>' +
        MoodFX.skeleton('block') +
    '</div>';

    html += '</div>'; // close stats-layout

    document.getElementById('stats-content').innerHTML = html;

    // two columns that stack on their own (so a tall box on one side doesn't leave a
    // gap on the other): moods, a month ago and top songs on the left, when you
    // listen and the calendar on the right, and the two-week graph across the bottom.
    // on phones the columns step aside (display: contents) and it's one list again
    MoodFX.onThisDay(document.getElementById('stats-otd'));
    var layout = document.querySelector('#stats-content .stats-layout');
    var graph = layout && layout.querySelector('.stats-graph');
    if (layout && graph) {
        [['stats-col stats-col-a', ['.stats-otd', '.stats-moods', '.stats-flashback', '.stats-top']],
         ['stats-col stats-col-b', ['.stats-time', '.stats-context', '.stats-calendar']]].forEach(function(c) {
            var col = document.createElement('div');
            col.className = c[0];
            c[1].forEach(function(sel) { var el = layout.querySelector(sel); if (el) col.appendChild(el); });
            layout.insertBefore(col, graph);
        });
    }
}


// ── local dates ────────────────────────────────────────
// the server stores times in UTC ("2026-10-28 15:20:00"). everything on this page
// uses the device's own timezone instead, so a song played at 11pm counts on the
// day you played it, not the UTC day
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function localKey(date) { return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()); }
function parseUTC(s) {
    if (!s) return null;
    s = String(s);
    var t = new Date(s.replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? '' : 'Z'));
    return isNaN(t) ? null : t;
}
// the local day a log belongs to: the day it was logged on (log_date, already in
// your timezone), otherwise the local date of its last play
function localDayOf(log) {
    if (log.log_date) return String(log.log_date).slice(0, 10);
    var t = parseUTC(log.last_logged);
    return t ? localKey(t) : null;
}

function buildLineGraph(logs) {
    logs = logs || [];

    // group plays by local date and mood
    var byDate = {};
    var moodSet = {};
    logs.forEach(function(log) {
        var d = localDayOf(log);
        if (!d) return;
        if (!byDate[d]) byDate[d] = {};
        byDate[d][log.mood] = (byDate[d][log.mood] || 0) + (Number(log.play_count) || 0);
    });

    // the last 14 days on this device's calendar, ending today (quiet days show as 0)
    var dates = [];
    var now = new Date();
    for (var back = 13; back >= 0; back--) {
        dates.push(localKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back)));
    }
    var activeDays = 0;
    dates.forEach(function(d) {
        if (!byDate[d]) return;
        activeDays++;
        Object.keys(byDate[d]).forEach(function(m) { moodSet[m] = true; });
    });
    var moods = Object.keys(moodSet);
    if (activeDays < 2) {
        var c0 = document.getElementById('mood-graph-container');
        if (c0) c0.innerHTML = '<div class="stats-card-title">the last two weeks</div><p style="color:var(--text-muted,#9384b8);font-size:13px;">log songs on a couple of different days to see your mood graph</p>';
        return;
    }

    var W = 600, H = 200, padL = 20, padR = 20, padT = 16, padB = 32;
    var gW = W - padL - padR, gH = H - padT - padB;

    // find max plays in any day/mood
    var maxVal = 1;
    dates.forEach(function(d) {
        moods.forEach(function(m) {
            var v = (byDate[d] && byDate[d][m]) || 0;
            if (v > maxVal) maxVal = v;
        });
    });

    var xStep = gW / (dates.length - 1);

    function x(i) { return padL + i * xStep; }
    function y(v) { return padT + gH - (v / maxVal) * gH; }

    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;">';

    // grid lines
    for (var g = 0; g <= 4; g++) {
        var gy = padT + (gH / 4) * g;
        svg += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" stroke="#1e1e1e" stroke-width="1"/>';
    }

    // lines per mood
    moods.forEach(function(mood) {
        var color = getMoodColor(mood);
        var pts = dates.map(function(d, i) {
            return x(i) + ',' + y((byDate[d] && byDate[d][mood]) || 0);
        });
        svg += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" opacity="0.85"/>';
        // dots
        dates.forEach(function(d, i) {
            var v = (byDate[d] && byDate[d][mood]) || 0;
            if (v > 0) {
                svg += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3" fill="' + color + '"/>';
            }
        });
    });

    // x-axis date labels — show first, last, and a few in between
    var labelIdxs = [0, Math.floor(dates.length / 2), dates.length - 1];
    labelIdxs.forEach(function(i) {
        var d = dates[i];
        var p = d ? d.split('-') : null;
        var label = p ? new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]))
            .toLocaleDateString(undefined, { day: 'numeric', month: 'short' }).toLowerCase() : '';
        svg += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="9" fill="#555" font-family="DM Sans,Segoe UI,sans-serif">' + label + '</text>';
    });

    svg += '</svg>';

    // legend
    var legend = '<div style="display:flex;flex-wrap:wrap;gap:10px 16px;margin-top:10px;">';
    moods.forEach(function(mood) {
        var color = getMoodColor(mood);
        legend += '<div style="display:flex;align-items:center;gap:5px;"><span style="width:10px;height:10px;border-radius:50%;background:' + color + ';display:inline-block;flex-shrink:0;"></span><span style="font-size:11px;color:var(--text-muted,#9384b8);">' + MoodFX.esc(mood) + '</span></div>';
    });
    legend += '</div>';

    var container = document.getElementById('mood-graph-container');
    if (container) container.innerHTML = '<div class="stats-card-title">the last two weeks</div>' + svg + legend;
}

// ── mood calendar ──────────────────────────────────────
// one month at a time, every day filled with the colour of the mood you
// played most that day (stronger colour = more plays). tap a day to see
// what you listened to.
var MoodCalendar = (function() {
    var MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    var days = {};            // 'YYYY-MM-DD' → { moods: {mood: plays}, total, songs: [log] }
    var view = null;          // { y, m } (m = 0..11)
    var selected = null;      // 'YYYY-MM-DD'
    var first = null;         // earliest month with logs

    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function keyOf(y, m, d) { return y + '-' + pad(m + 1) + '-' + pad(d); }
    function todayKey() { var t = new Date(); return keyOf(t.getFullYear(), t.getMonth(), t.getDate()); }

    // the day a log belongs to: its own day (in your timezone) when the server sends it,
    // otherwise the local date of when it was last played
    function dayOf(log) {
        if (log.log_date) return String(log.log_date).slice(0, 10);
        if (!log.last_logged) return null;
        var t = new Date(String(log.last_logged).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(log.last_logged) ? '' : 'Z'));
        return isNaN(t) ? null : keyOf(t.getFullYear(), t.getMonth(), t.getDate());
    }

    // the day's cover: the album of its most-played song in that day's main mood
    // (any song with a cover if none of those has one)
    function dayCover(day, mood) {
        var best = null;
        day.songs.forEach(function(s) {
            if (!s.album_art) return;
            var score = (Number(s.play_count) || 0) + (s.mood === mood ? 1000 : 0);
            if (!best || score > best.score) best = { score: score, art: s.album_art };
        });
        return best ? best.art : null;
    }

    function mainMood(day) {
        var best = null;
        Object.keys(day.moods).forEach(function(m) { if (!best || day.moods[m] > day.moods[best]) best = m; });
        return best;
    }

    function show(logs) {
        days = {};
        first = null;
        (logs || []).forEach(function(log) {
            var k = dayOf(log);
            if (!k) return;
            var d = days[k] || (days[k] = { moods: {}, total: 0, songs: [] });
            var plays = Math.max(1, Number(log.play_count) || 0);
            d.moods[log.mood] = (d.moods[log.mood] || 0) + plays;
            d.total += plays;
            d.songs.push(log);
            if (!first || k < first) first = k;
        });
        var t = new Date();
        if (!view) {
            view = { y: t.getFullYear(), m: t.getMonth() };
            // early in a month with nothing logged yet: open on the latest month that has songs
            var latest = Object.keys(days).sort().pop();
            var thisMonth = keyOf(view.y, view.m, 1).slice(0, 7);
            if (latest && latest.slice(0, 7) < thisMonth) view = { y: Number(latest.slice(0, 4)), m: Number(latest.slice(5, 7)) - 1 };
        }
        draw();
    }

    function move(step) {
        var m = view.m + step, y = view.y;
        if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; }
        view = { y: y, m: m };
        selected = null;
        draw(step);
    }

    function draw(step) {
        var box = document.getElementById('mood-calendar');
        if (!box) return;
        var t = new Date();
        var isNow = view.y === t.getFullYear() && view.m === t.getMonth();
        var firstKey = keyOf(view.y, view.m, 1);
        var canBack = first && first.slice(0, 7) < firstKey.slice(0, 7);
        var daysIn = new Date(view.y, view.m + 1, 0).getDate();
        var lead = (new Date(view.y, view.m, 1).getDay() + 6) % 7;      // weeks start on monday
        var today = todayKey();

        // busiest day this month sets the scale for colour strength
        var maxPlays = 1, moodDays = {};
        for (var d = 1; d <= daysIn; d++) {
            var day = days[keyOf(view.y, view.m, d)];
            if (!day) continue;
            maxPlays = Math.max(maxPlays, day.total);
            var mm = mainMood(day);
            moodDays[mm] = (moodDays[mm] || 0) + 1;
        }

        var cells = '';
        for (var i = 0; i < lead; i++) cells += '<span class="mc-cell mc-pad" aria-hidden="true"></span>';
        for (d = 1; d <= daysIn; d++) {
            var k = keyOf(view.y, view.m, d);
            var info = days[k];
            var cls = 'mc-cell' + (k === today ? ' mc-today' : '') + (k === selected ? ' mc-selected' : '') + (k > today ? ' mc-future' : '');
            if (!info) {
                cells += '<span class="' + cls + ' mc-empty"><span class="mc-num">' + d + '</span></span>';
                continue;
            }
            var mood = mainMood(info);
            var others = Object.keys(info.moods).filter(function(m) { return m !== mood; }).slice(0, 3);
            var strength = Math.round(38 + 52 * Math.min(1, info.total / maxPlays));
            var art = dayCover(info, mood);
            cells += '<button type="button" class="' + cls + ' mc-filled' + (art ? ' mc-art' : '') + '" data-day="' + k + '" ' +
                'style="--mc:' + MoodFX.color(mood) + ';--mc-mix:' + strength + '%;' +
                    (art ? '--mc-art:url(&quot;' + MoodFX.esc(art).replace(/[()]/g, function(c) { return c === '(' ? '%28' : '%29'; }) + '&quot;);' : '') + '" ' +
                'aria-label="' + d + ' ' + MONTHS[view.m] + ': mostly ' + MoodFX.esc(mood) + ', ' + info.total + ' play' + (info.total === 1 ? '' : 's') + '">' +
                '<span class="mc-num">' + d + '</span>' +
                (others.length ? '<span class="mc-dots">' + others.map(function(m) { return '<i style="background:' + MoodFX.color(m) + '"></i>'; }).join('') + '</span>' : '') +
                '</button>';
        }

        var legendMoods = Object.keys(moodDays).sort(function(a, b) { return moodDays[b] - moodDays[a]; });
        var legend = legendMoods.length
            ? legendMoods.map(function(m) {
                return '<span class="mc-key"><i style="background:' + MoodFX.color(m) + '"></i>' + MoodFX.esc(m) + ' <b>' + moodDays[m] + 'd</b></span>';
            }).join('')
            : '<span class="mc-none">no songs logged this month</span>';

        var chevron = function(dir) {
            return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + (dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7') + '"/></svg>';
        };

        box.innerHTML =
            '<div class="mc-head">' +
                '<div class="stats-card-title" style="margin:0;">your month in moods</div>' +
                '<div class="mc-nav">' +
                    '<button type="button" class="mc-arrow" data-step="-1" aria-label="previous month"' + (canBack ? '' : ' disabled') + '>' + chevron(-1) + '</button>' +
                    '<span class="mc-month">' + MONTHS[view.m] + ' ' + view.y + '</span>' +
                    '<button type="button" class="mc-arrow" data-step="1" aria-label="next month"' + (isNow ? ' disabled' : '') + '>' + chevron(1) + '</button>' +
                '</div>' +
            '</div>' +
            '<div class="mc-grid' + (step ? (step < 0 ? ' mc-in-left' : ' mc-in-right') : '') + '">' +
                ['m', 't', 'w', 't', 'f', 's', 's'].map(function(w) { return '<span class="mc-wd">' + w + '</span>'; }).join('') +
                cells +
            '</div>' +
            '<div class="mc-legend">' + legend + '</div>' +
            '<div class="mc-detail" id="mc-detail">' + detailHTML(selected) + '</div>';
    }

    function detailHTML(k) {
        if (!k || !days[k]) return '<div class="mc-hint">tap a day to see what you were listening to</div>';
        var info = days[k];
        var parts = k.split('-');
        var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        var label = date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).toLowerCase();
        var songs = info.songs.slice().sort(function(a, b) { return (Number(b.play_count) || 0) - (Number(a.play_count) || 0); });
        return '<div class="mc-detail-head">' + MoodFX.esc(label) +
                '<span>' + info.total + ' play' + (info.total === 1 ? '' : 's') + ', mostly ' + MoodFX.esc(mainMood(info)) + '</span></div>' +
            songs.map(function(s) {
                var c = MoodFX.color(s.mood);
                return '<div class="mc-song" style="--mc:' + c + '">' +
                    (s.album_art ? '<img src="' + MoodFX.esc(s.album_art) + '" alt="" loading="lazy" />' : '<span class="mc-song-art"></span>') +
                    '<div class="mc-song-info">' +
                        '<div class="mc-song-title">' + MoodFX.esc(s.title) + '</div>' +
                        '<div class="mc-song-sub">' + MoodFX.esc(s.artist) + '</div>' +
                        (s.note ? '<div class="mc-song-note">“' + MoodFX.esc(s.note) + '”</div>' : '') +
                    '</div>' +
                    '<div class="mc-song-meta"><span class="mc-song-mood">' + MoodFX.esc(s.mood) + '</span>' +
                        '<span>' + (Number(s.play_count) || 0) + ' play' + (Number(s.play_count) === 1 ? '' : 's') + '</span></div>' +
                '</div>';
            }).join('');
    }

    document.addEventListener('click', function(e) {
        var box = document.getElementById('mood-calendar');
        if (!box || !box.contains(e.target)) return;
        var arrow = e.target.closest('.mc-arrow');
        if (arrow && !arrow.disabled) return move(Number(arrow.dataset.step));
        var cell = e.target.closest('.mc-filled');
        if (!cell) return;
        selected = selected === cell.dataset.day ? null : cell.dataset.day;
        box.querySelectorAll('.mc-selected').forEach(function(c) { c.classList.remove('mc-selected'); });
        if (selected) cell.classList.add('mc-selected');
        var det = document.getElementById('mc-detail');
        det.innerHTML = detailHTML(selected);
        det.classList.remove('mc-pop'); void det.offsetWidth; det.classList.add('mc-pop');
    });

    return { show: show };
})();

var _lb = document.getElementById('logout-btn'); if (_lb) _lb.addEventListener('click', logout);

document.getElementById('stats-content').innerHTML =
    MoodFX.skeleton('stats', 4) +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">' + MoodFX.skeleton('block') + MoodFX.skeleton('block') + '</div>' +
    MoodFX.skeleton('block');

apiCallCached('/logs/stats', function(err, result) {
    if (err || !result.data) {
        document.getElementById('stats-content').innerHTML = MoodFX.emptyState({ art: 'offline', title: 'couldn’t load your stats', text: 'check your connection and try again', action: { label: 'try again', reload: true } });
        return;
    }
    render(result.data);
    // fetch per-day logs for the graph
    apiCallCached('/logs/perday', function(err2, r2) {
        if (!err2 && r2 && Array.isArray(r2.data)) perdayLogs = r2.data;
        // each part on its own, so one that trips over your data can't stop the others
        // (before, a problem in the calendar also hid the recap button and "what we noticed")
        function safely(name, fn) { try { fn(); } catch (e) { if (window.console) console.error('stats: ' + name + ' failed', e); } }
        if (!err2 && r2 && r2.data) {
            safely('graph', function() { buildLineGraph(r2.data); });
            safely('calendar', function() { MoodCalendar.show(r2.data); });
            safely('recap', function() { if (window.MoodRecap) MoodRecap.show(r2.data); });
            safely('tags', function() { drawContexts(r2.data); });
        }
        else { MoodCalendar.show([]); var c = document.getElementById('mood-graph-container'); if (c) c.innerHTML = '<div class="stats-card-title">the last two weeks</div><p style="color:var(--text-muted,#9384b8);font-size:13px;">not enough data yet</p>'; }
    });
});

// ── the monthly recap button ───────────────────────────
// opens the recap pop-up (recap.js). works even if recap.js hasn't loaded yet:
// it's fetched on the first tap, with your per-day logs if they aren't here yet
var perdayLogs;   // (no "= null": a saved copy may already have filled it in above)
document.addEventListener('click', function(e) {
    var btn = e.target.closest && e.target.closest('#recap-open');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    function fail() { btn.disabled = false; MoodFX.toast('couldn’t open your recap, try again'); }
    function withLogs(cb) {
        if (perdayLogs) return cb(perdayLogs);
        apiCall('/logs/perday', 'GET', null, function(err, res) {
            if (err || !res || res.status !== 200 || !Array.isArray(res.data)) return fail();
            perdayLogs = res.data; cb(perdayLogs);
        });
    }
    function withRecap(cb) {
        if (window.MoodRecap && MoodRecap.open) return cb();
        var sc = document.createElement('script');
        sc.src = 'js/recap.js';
        sc.onload = function() { window.MoodRecap && MoodRecap.open ? cb() : fail(); };
        sc.onerror = fail;
        document.head.appendChild(sc);
    }
    withRecap(function() {
        withLogs(function(logs) {
            btn.disabled = false;
            try { MoodRecap.show(logs); MoodRecap.open(); } catch (err) { if (window.console) console.error('stats: recap failed', err); fail(); }
        });
    });
});

// ── what you play while… (context tags) ────────────────
// for each tag you've used: your main mood then, and the song you played most
function drawContexts(logs) {
    var box = document.getElementById('stats-context');
    if (!box) return;
    var by = {};
    logs.forEach(function(l) {
        if (!l.context) return;
        var p = Math.max(1, Number(l.play_count) || 0);
        var c = by[l.context] || (by[l.context] = { plays: 0, moods: {}, songs: {} });
        c.plays += p;
        c.moods[l.mood] = (c.moods[l.mood] || 0) + p;
        var k = l.song_id;
        if (!c.songs[k]) c.songs[k] = { title: l.title, plays: 0 };
        c.songs[k].plays += p;
    });// stats.js
requireAuth();

var MOOD_COLORS = {
    happy: '#f2c84b', sad: '#378add', hype: '#b07a50',
    heartbreak: '#d4537e', nostalgic: '#7f77dd', focused: '#1D9E75', chill: '#888780'
};

// built-in moods use MOOD_COLORS; custom moods use their own colour (see MoodFX.color)
function getMoodColor(mood) {
    return MOOD_COLORS[mood] || MoodFX.color(mood);
}

function getPeakTime(tod) {
    var times = { morning: tod.morning || 0, afternoon: tod.afternoon || 0, evening: tod.evening || 0, 'late night': tod.late_night || 0 };
    return Object.keys(times).reduce(function(a, b) { return times[a] > times[b] ? a : b; });
}

// "248 plays of 97 songs over 31 days, mostly ● nostalgic."
function plural(n, one, many) { return n === 1 ? one : many; }
function statsSentence(stats, moods) {
    var plays = Number(stats.total_plays) || 0, songs = Number(stats.unique_songs) || 0, days = Number(stats.days_active) || 0;
    var num = function(n) { return '<span class="ss-num">' + n + '</span>'; };
    var top = moods.length > 0 ? moods[0].mood : null;
    if (!plays && !songs) return '<p class="stats-sentence">nothing logged yet. pick a mood in your journal and play something.</p>';
    return '<p class="stats-sentence">' +
        num(plays) + ' ' + plural(plays, 'play', 'plays') + ' of ' + num(songs) + ' ' + plural(songs, 'song', 'songs') +
        ' over ' + num(days) + ' ' + plural(days, 'day', 'days') +
        (top ? ', mostly <span class="ss-mood" style="--mc:' + getMoodColor(top) + '">' + MoodFX.esc(top) + '</span>' : '') + '.' +
    '</p>';
}

function render(data) {
    var stats = data.stats || {};
    var moods = data.moods || [];
    var topSongs = data.topSongs || [];
    var tod = data.timeOfDay || {};
    var flashback = data.flashback || [];

    var maxMoodPlays = moods.length > 0 ? moods[0].total_plays : 1;
    var maxTime = Math.max(tod.morning || 0, tod.afternoon || 0, tod.evening || 0, tod.late_night || 0) || 1;
    var peakTime = getPeakTime(tod);

    var html = '<div class="stats-layout">';

    // summary
    // the monthly recap opens from this button (it only opens by itself on the 1st)
    var hasPlays = (Number(stats.total_plays) || 0) > 0 || (Number(stats.unique_songs) || 0) > 0;
    html += '<div class="stats-summary">' + statsSentence(stats, moods) +
        (hasPlays ? '<button type="button" id="recap-open" class="recap-open-btn" aria-haspopup="dialog">' + MoodFX.icon('sparkles') + '<span><span class="rb-long">your </span>monthly recap</span></button>' : '') +
        (hasPlays ? '<a href="wrapped.html" id="wrapped-open" class="recap-open-btn wrapped-open-btn">' + MoodFX.icon('flame') + '<span>' + new Date().getFullYear() + ' wrapped</span></a>' : '') +
        '</div>';

    // flashback
    if (flashback.length > 0) {
        var fbMood = flashback[0].mood;
        html += '<div class="flashback-card stats-flashback">' +
            '<div class="flashback-label">' + MoodFX.icon('calendar') + 'a month ago</div>' +
            '<div class="flashback-subtitle">you were feeling ' + MoodFX.esc(fbMood) + ' and listening to these</div>' +
            '<div class="flashback-songs">' +
            flashback.map(function(s) {
                return '<div class="flashback-song">' +
                    (s.album_art ? '<img class="flashback-art" src="' + MoodFX.esc(s.album_art) + '" alt="' 
                    + MoodFX.esc(s.title) + '" />' : '<div class="flashback-art"></div>') +
                    '<div class="flashback-title">' + MoodFX.esc(s.title) + '</div>' +
                    '<div class="flashback-plays">' + s.total_plays + ' plays</div>' +
                '</div>';
            }).join('') +
            '</div></div>';
    }

    // mood breakdown - main column
    html += '<div class="stats-card stats-moods"><div class="stats-card-title">moods</div>';
    moods.forEach(function(m) {
        var pct = Math.round((m.total_plays / maxMoodPlays) * 100);
        html += '<div class="mood-bar-row">' +
            '<div class="mood-bar-name">' + MoodFX.esc(m.mood) + '</div>' +
            '<div class="mood-bar-track"><div class="mood-bar-fill" style="width:' + pct + '%;background:' + getMoodColor(m.mood) + ';"></div></div>' +
            '<div class="mood-bar-count">' + m.total_plays + '</div>' +
        '</div>';
    });
    html += '</div>';

    // time of day - sidebar
    html += '<div class="stats-card stats-time"><div class="stats-card-title">when you listen</div>' +
        '<div class="time-bar-row"><div class="time-bar-label">morning</div><div class="time-bar-track"><div class="time-bar-fill" style="width:' 
        + Math.round(((tod.morning||0)/maxTime)*100) + '%;"></div></div></div>' +
        '<div class="time-bar-row"><div class="time-bar-label">afternoon</div><div class="time-bar-track"><div class="time-bar-fill" style="width:' 
        + Math.round(((tod.afternoon||0)/maxTime)*100) + '%;"></div></div></div>' +
        '<div class="time-bar-row"><div class="time-bar-label">evening</div><div class="time-bar-track"><div class="time-bar-fill" style="width:'
         + Math.round(((tod.evening||0)/maxTime)*100) + '%;"></div></div></div>' +
        '<div class="time-bar-row"><div class="time-bar-label">late night</div><div class="time-bar-track"><div class="time-bar-fill" style="width:' 
        + Math.round(((tod.late_night||0)/maxTime)*100) + '%;"></div></div></div>' +
        '<div style="font-size:11px;color:var(--text-muted,#9384b8);margin-top:10px;">you\'re mostly a ' + peakTime + ' listener</div>' +
    '</div>';

    // what you play while studying, commuting… (filled in once the per-day logs arrive)
    html += '<div class="stats-card stats-context" id="stats-context" hidden></div>';

    // two-week graph - full width
    // "on this day": shown on phones only (the journal page has it on tablets and laptops)
    html += '<section id="stats-otd" class="otd-card stats-otd" aria-label="on this day" hidden></section>';

    html += '<div class="stats-card stats-graph" id="mood-graph-container">' +
        '<div class="stats-card-title">the last two weeks</div>' +
        MoodFX.skeleton('block') +
    '</div>';

    // top songs - main column
    if (topSongs.length > 0) {
        html += '<div class="stats-card stats-top"><div class="stats-card-title">most played</div>';
        topSongs.forEach(function(s, i) {
            html += '<div class="top-song-row">' +
                '<div class="top-song-num">' + (i + 1) + '</div>' +
                (s.album_art ? '<img class="top-song-art" src="' + MoodFX.esc(s.album_art) + '" alt="' + MoodFX.esc(s.title) + '" />' :
                 '<div class="top-song-art"></div>') +
                '<div class="top-song-info"><div class="top-song-title">' + MoodFX.esc(s.title) + '</div><div class="top-song-artist">' 
                + MoodFX.esc(s.artist) + '</div></div>' +
                '<div class="top-song-plays">' + s.total_plays + ' plays</div>' +
            '</div>';
        });
        html += '</div>';
    }

    // mood calendar - sidebar
    html += '<div class="stats-card mood-cal stats-calendar" id="mood-calendar">' +
        '<div class="stats-card-title">your month in moods</div>' +
        MoodFX.skeleton('block') +
    '</div>';

    html += '</div>'; // close stats-layout

    document.getElementById('stats-content').innerHTML = html;

    // two columns that stack on their own (so a tall box on one side doesn't leave a
    // gap on the other): moods, a month ago and top songs on the left, when you
    // listen and the calendar on the right, and the two-week graph across the bottom.
    // on phones the columns step aside (display: contents) and it's one list again
    MoodFX.onThisDay(document.getElementById('stats-otd'));
    var layout = document.querySelector('#stats-content .stats-layout');
    var graph = layout && layout.querySelector('.stats-graph');
    if (layout && graph) {
        [['stats-col stats-col-a', ['.stats-otd', '.stats-moods', '.stats-flashback', '.stats-top']],
         ['stats-col stats-col-b', ['.stats-time', '.stats-context', '.stats-calendar']]].forEach(function(c) {
            var col = document.createElement('div');
            col.className = c[0];
            c[1].forEach(function(sel) { var el = layout.querySelector(sel); if (el) col.appendChild(el); });
            layout.insertBefore(col, graph);
        });
    }
}


// ── local dates ────────────────────────────────────────
// the server stores times in UTC ("2026-10-28 15:20:00"). everything on this page
// uses the device's own timezone instead, so a song played at 11pm counts on the
// day you played it, not the UTC day
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function localKey(date) { return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()); }
function parseUTC(s) {
    if (!s) return null;
    s = String(s);
    var t = new Date(s.replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? '' : 'Z'));
    return isNaN(t) ? null : t;
}
// the local day a log belongs to: the day it was logged on (log_date, already in
// your timezone), otherwise the local date of its last play
function localDayOf(log) {
    if (log.log_date) return String(log.log_date).slice(0, 10);
    var t = parseUTC(log.last_logged);
    return t ? localKey(t) : null;
}

function buildLineGraph(logs) {
    logs = logs || [];

    // group plays by local date and mood
    var byDate = {};
    var moodSet = {};
    logs.forEach(function(log) {
        var d = localDayOf(log);
        if (!d) return;
        if (!byDate[d]) byDate[d] = {};
        byDate[d][log.mood] = (byDate[d][log.mood] || 0) + (Number(log.play_count) || 0);
    });

    // the last 14 days on this device's calendar, ending today (quiet days show as 0)
    var dates = [];
    var now = new Date();
    for (var back = 13; back >= 0; back--) {
        dates.push(localKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back)));
    }
    var activeDays = 0;
    dates.forEach(function(d) {
        if (!byDate[d]) return;
        activeDays++;
        Object.keys(byDate[d]).forEach(function(m) { moodSet[m] = true; });
    });
    var moods = Object.keys(moodSet);
    if (activeDays < 2) {
        var c0 = document.getElementById('mood-graph-container');
        if (c0) c0.innerHTML = '<div class="stats-card-title">the last two weeks</div><p style="color:var(--text-muted,#9384b8);font-size:13px;">log songs on a couple of different days to see your mood graph</p>';
        return;
    }

    var W = 600, H = 200, padL = 20, padR = 20, padT = 16, padB = 32;
    var gW = W - padL - padR, gH = H - padT - padB;

    // find max plays in any day/mood
    var maxVal = 1;
    dates.forEach(function(d) {
        moods.forEach(function(m) {
            var v = (byDate[d] && byDate[d][m]) || 0;
            if (v > maxVal) maxVal = v;
        });
    });

    var xStep = gW / (dates.length - 1);

    function x(i) { return padL + i * xStep; }
    function y(v) { return padT + gH - (v / maxVal) * gH; }

    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;">';

    // grid lines
    for (var g = 0; g <= 4; g++) {
        var gy = padT + (gH / 4) * g;
        svg += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" stroke="#1e1e1e" stroke-width="1"/>';
    }

    // lines per mood
    moods.forEach(function(mood) {
        var color = getMoodColor(mood);
        var pts = dates.map(function(d, i) {
            return x(i) + ',' + y((byDate[d] && byDate[d][mood]) || 0);
        });
        svg += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" opacity="0.85"/>';
        // dots
        dates.forEach(function(d, i) {
            var v = (byDate[d] && byDate[d][mood]) || 0;
            if (v > 0) {
                svg += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3" fill="' + color + '"/>';
            }
        });
    });

    // x-axis date labels — show first, last, and a few in between
    var labelIdxs = [0, Math.floor(dates.length / 2), dates.length - 1];
    labelIdxs.forEach(function(i) {
        var d = dates[i];
        var p = d ? d.split('-') : null;
        var label = p ? new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]))
            .toLocaleDateString(undefined, { day: 'numeric', month: 'short' }).toLowerCase() : '';
        svg += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="9" fill="#555" font-family="DM Sans,Segoe UI,sans-serif">' + label + '</text>';
    });

    svg += '</svg>';

    // legend
    var legend = '<div style="display:flex;flex-wrap:wrap;gap:10px 16px;margin-top:10px;">';
    moods.forEach(function(mood) {
        var color = getMoodColor(mood);
        legend += '<div style="display:flex;align-items:center;gap:5px;"><span style="width:10px;height:10px;border-radius:50%;background:' + color + ';display:inline-block;flex-shrink:0;"></span><span style="font-size:11px;color:var(--text-muted,#9384b8);">' + MoodFX.esc(mood) + '</span></div>';
    });
    legend += '</div>';

    var container = document.getElementById('mood-graph-container');
    if (container) container.innerHTML = '<div class="stats-card-title">the last two weeks</div>' + svg + legend;
}

// ── mood calendar ──────────────────────────────────────
// one month at a time, every day filled with the colour of the mood you
// played most that day (stronger colour = more plays). tap a day to see
// what you listened to.
var MoodCalendar = (function() {
    var MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    var days = {};            // 'YYYY-MM-DD' → { moods: {mood: plays}, total, songs: [log] }
    var view = null;          // { y, m } (m = 0..11)
    var selected = null;      // 'YYYY-MM-DD'
    var first = null;         // earliest month with logs

    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function keyOf(y, m, d) { return y + '-' + pad(m + 1) + '-' + pad(d); }
    function todayKey() { var t = new Date(); return keyOf(t.getFullYear(), t.getMonth(), t.getDate()); }

    // the day a log belongs to: its own day (in your timezone) when the server sends it,
    // otherwise the local date of when it was last played
    function dayOf(log) {
        if (log.log_date) return String(log.log_date).slice(0, 10);
        if (!log.last_logged) return null;
        var t = new Date(String(log.last_logged).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(log.last_logged) ? '' : 'Z'));
        return isNaN(t) ? null : keyOf(t.getFullYear(), t.getMonth(), t.getDate());
    }

    // the day's cover: the album of its most-played song in that day's main mood
    // (any song with a cover if none of those has one)
    function dayCover(day, mood) {
        var best = null;
        day.songs.forEach(function(s) {
            if (!s.album_art) return;
            var score = (Number(s.play_count) || 0) + (s.mood === mood ? 1000 : 0);
            if (!best || score > best.score) best = { score: score, art: s.album_art };
        });
        return best ? best.art : null;
    }

    function mainMood(day) {
        var best = null;
        Object.keys(day.moods).forEach(function(m) { if (!best || day.moods[m] > day.moods[best]) best = m; });
        return best;
    }

    function show(logs) {
        days = {};
        first = null;
        (logs || []).forEach(function(log) {
            var k = dayOf(log);
            if (!k) return;
            var d = days[k] || (days[k] = { moods: {}, total: 0, songs: [] });
            var plays = Math.max(1, Number(log.play_count) || 0);
            d.moods[log.mood] = (d.moods[log.mood] || 0) + plays;
            d.total += plays;
            d.songs.push(log);
            if (!first || k < first) first = k;
        });
        var t = new Date();
        if (!view) {
            view = { y: t.getFullYear(), m: t.getMonth() };
            // early in a month with nothing logged yet: open on the latest month that has songs
            var latest = Object.keys(days).sort().pop();
            var thisMonth = keyOf(view.y, view.m, 1).slice(0, 7);
            if (latest && latest.slice(0, 7) < thisMonth) view = { y: Number(latest.slice(0, 4)), m: Number(latest.slice(5, 7)) - 1 };
        }
        draw();
    }

    function move(step) {
        var m = view.m + step, y = view.y;
        if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; }
        view = { y: y, m: m };
        selected = null;
        draw(step);
    }

    function draw(step) {
        var box = document.getElementById('mood-calendar');
        if (!box) return;
        var t = new Date();
        var isNow = view.y === t.getFullYear() && view.m === t.getMonth();
        var firstKey = keyOf(view.y, view.m, 1);
        var canBack = first && first.slice(0, 7) < firstKey.slice(0, 7);
        var daysIn = new Date(view.y, view.m + 1, 0).getDate();
        var lead = (new Date(view.y, view.m, 1).getDay() + 6) % 7;      // weeks start on monday
        var today = todayKey();

        // busiest day this month sets the scale for colour strength
        var maxPlays = 1, moodDays = {};
        for (var d = 1; d <= daysIn; d++) {
            var day = days[keyOf(view.y, view.m, d)];
            if (!day) continue;
            maxPlays = Math.max(maxPlays, day.total);
            var mm = mainMood(day);
            moodDays[mm] = (moodDays[mm] || 0) + 1;
        }

        var cells = '';
        for (var i = 0; i < lead; i++) cells += '<span class="mc-cell mc-pad" aria-hidden="true"></span>';
        for (d = 1; d <= daysIn; d++) {
            var k = keyOf(view.y, view.m, d);
            var info = days[k];
            var cls = 'mc-cell' + (k === today ? ' mc-today' : '') + (k === selected ? ' mc-selected' : '') + (k > today ? ' mc-future' : '');
            if (!info) {
                cells += '<span class="' + cls + ' mc-empty"><span class="mc-num">' + d + '</span></span>';
                continue;
            }
            var mood = mainMood(info);
            var others = Object.keys(info.moods).filter(function(m) { return m !== mood; }).slice(0, 3);
            var strength = Math.round(38 + 52 * Math.min(1, info.total / maxPlays));
            var art = dayCover(info, mood);
            cells += '<button type="button" class="' + cls + ' mc-filled' + (art ? ' mc-art' : '') + '" data-day="' + k + '" ' +
                'style="--mc:' + MoodFX.color(mood) + ';--mc-mix:' + strength + '%;' +
                    (art ? '--mc-art:url(&quot;' + MoodFX.esc(art).replace(/[()]/g, function(c) { return c === '(' ? '%28' : '%29'; }) + '&quot;);' : '') + '" ' +
                'aria-label="' + d + ' ' + MONTHS[view.m] + ': mostly ' + MoodFX.esc(mood) + ', ' + info.total + ' play' + (info.total === 1 ? '' : 's') + '">' +
                '<span class="mc-num">' + d + '</span>' +
                (others.length ? '<span class="mc-dots">' + others.map(function(m) { return '<i style="background:' + MoodFX.color(m) + '"></i>'; }).join('') + '</span>' : '') +
                '</button>';
        }

        var legendMoods = Object.keys(moodDays).sort(function(a, b) { return moodDays[b] - moodDays[a]; });
        var legend = legendMoods.length
            ? legendMoods.map(function(m) {
                return '<span class="mc-key"><i style="background:' + MoodFX.color(m) + '"></i>' + MoodFX.esc(m) + ' <b>' + moodDays[m] + 'd</b></span>';
            }).join('')
            : '<span class="mc-none">no songs logged this month</span>';

        var chevron = function(dir) {
            return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + (dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7') + '"/></svg>';
        };

        box.innerHTML =
            '<div class="mc-head">' +
                '<div class="stats-card-title" style="margin:0;">your month in moods</div>' +
                '<div class="mc-nav">' +
                    '<button type="button" class="mc-arrow" data-step="-1" aria-label="previous month"' + (canBack ? '' : ' disabled') + '>' + chevron(-1) + '</button>' +
                    '<span class="mc-month">' + MONTHS[view.m] + ' ' + view.y + '</span>' +
                    '<button type="button" class="mc-arrow" data-step="1" aria-label="next month"' + (isNow ? ' disabled' : '') + '>' + chevron(1) + '</button>' +
                '</div>' +
            '</div>' +
            '<div class="mc-grid' + (step ? (step < 0 ? ' mc-in-left' : ' mc-in-right') : '') + '">' +
                ['m', 't', 'w', 't', 'f', 's', 's'].map(function(w) { return '<span class="mc-wd">' + w + '</span>'; }).join('') +
                cells +
            '</div>' +
            '<div class="mc-legend">' + legend + '</div>' +
            '<div class="mc-detail" id="mc-detail">' + detailHTML(selected) + '</div>';
    }

    function detailHTML(k) {
        if (!k || !days[k]) return '<div class="mc-hint">tap a day to see what you were listening to</div>';
        var info = days[k];
        var parts = k.split('-');
        var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        var label = date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).toLowerCase();
        var songs = info.songs.slice().sort(function(a, b) { return (Number(b.play_count) || 0) - (Number(a.play_count) || 0); });
        return '<div class="mc-detail-head">' + MoodFX.esc(label) +
                '<span>' + info.total + ' play' + (info.total === 1 ? '' : 's') + ', mostly ' + MoodFX.esc(mainMood(info)) + '</span></div>' +
            songs.map(function(s) {
                var c = MoodFX.color(s.mood);
                return '<div class="mc-song" style="--mc:' + c + '">' +
                    (s.album_art ? '<img src="' + MoodFX.esc(s.album_art) + '" alt="" loading="lazy" />' : '<span class="mc-song-art"></span>') +
                    '<div class="mc-song-info">' +
                        '<div class="mc-song-title">' + MoodFX.esc(s.title) + '</div>' +
                        '<div class="mc-song-sub">' + MoodFX.esc(s.artist) + '</div>' +
                        (s.note ? '<div class="mc-song-note">“' + MoodFX.esc(s.note) + '”</div>' : '') +
                    '</div>' +
                    '<div class="mc-song-meta"><span class="mc-song-mood">' + MoodFX.esc(s.mood) + '</span>' +
                        '<span>' + (Number(s.play_count) || 0) + ' play' + (Number(s.play_count) === 1 ? '' : 's') + '</span></div>' +
                '</div>';
            }).join('');
    }

    document.addEventListener('click', function(e) {
        var box = document.getElementById('mood-calendar');
        if (!box || !box.contains(e.target)) return;
        var arrow = e.target.closest('.mc-arrow');
        if (arrow && !arrow.disabled) return move(Number(arrow.dataset.step));
        var cell = e.target.closest('.mc-filled');
        if (!cell) return;
        selected = selected === cell.dataset.day ? null : cell.dataset.day;
        box.querySelectorAll('.mc-selected').forEach(function(c) { c.classList.remove('mc-selected'); });
        if (selected) cell.classList.add('mc-selected');
        var det = document.getElementById('mc-detail');
        det.innerHTML = detailHTML(selected);
        det.classList.remove('mc-pop'); void det.offsetWidth; det.classList.add('mc-pop');
    });

    return { show: show };
})();

var _lb = document.getElementById('logout-btn'); if (_lb) _lb.addEventListener('click', logout);

document.getElementById('stats-content').innerHTML =
    MoodFX.skeleton('stats', 4) +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">' + MoodFX.skeleton('block') + MoodFX.skeleton('block') + '</div>' +
    MoodFX.skeleton('block');

apiCallCached('/logs/stats', function(err, result) {
    if (err || !result.data) {
        document.getElementById('stats-content').innerHTML = MoodFX.emptyState({ art: 'offline', title: 'couldn’t load your stats', text: 'check your connection and try again', action: { label: 'try again', reload: true } });
        return;
    }
    render(result.data);
    // fetch per-day logs for the graph
    apiCallCached('/logs/perday', function(err2, r2) {
        if (!err2 && r2 && Array.isArray(r2.data)) perdayLogs = r2.data;
        // each part on its own, so one that trips over your data can't stop the others
        // (before, a problem in the calendar also hid the recap button and "what we noticed")
        function safely(name, fn) { try { fn(); } catch (e) { if (window.console) console.error('stats: ' + name + ' failed', e); } }
        if (!err2 && r2 && r2.data) {
            safely('graph', function() { buildLineGraph(r2.data); });
            safely('calendar', function() { MoodCalendar.show(r2.data); });
            safely('recap', function() { if (window.MoodRecap) MoodRecap.show(r2.data); });
            safely('tags', function() { drawContexts(r2.data); });
        }
        else { MoodCalendar.show([]); var c = document.getElementById('mood-graph-container'); if (c) c.innerHTML = '<div class="stats-card-title">the last two weeks</div><p style="color:var(--text-muted,#9384b8);font-size:13px;">not enough data yet</p>'; }
    });
});

// ── the monthly recap button ───────────────────────────
// opens the recap pop-up (recap.js). works even if recap.js hasn't loaded yet:
// it's fetched on the first tap, with your per-day logs if they aren't here yet
var perdayLogs;   // (no "= null": a saved copy may already have filled it in above)
document.addEventListener('click', function(e) {
    var btn = e.target.closest && e.target.closest('#recap-open');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    function fail() { btn.disabled = false; MoodFX.toast('couldn’t open your recap, try again'); }
    function withLogs(cb) {
        if (perdayLogs) return cb(perdayLogs);
        apiCall('/logs/perday', 'GET', null, function(err, res) {
            if (err || !res || res.status !== 200 || !Array.isArray(res.data)) return fail();
            perdayLogs = res.data; cb(perdayLogs);
        });
    }
    function withRecap(cb) {
        if (window.MoodRecap && MoodRecap.open) return cb();
        var sc = document.createElement('script');
        sc.src = 'js/recap.js';
        sc.onload = function() { window.MoodRecap && MoodRecap.open ? cb() : fail(); };
        sc.onerror = fail;
        document.head.appendChild(sc);
    }
    withRecap(function() {
        withLogs(function(logs) {
            btn.disabled = false;
            try { MoodRecap.show(logs); MoodRecap.open(); } catch (err) { if (window.console) console.error('stats: recap failed', err); fail(); }
        });
    });
});

// ── what you play while… (context tags) ────────────────
// for each tag you've used: your main mood then, and the song you played most
function drawContexts(logs) {
    var box = document.getElementById('stats-context');
    if (!box) return;
    var by = {};
    logs.forEach(function(l) {
        if (!l.context) return;
        var p = Math.max(1, Number(l.play_count) || 0);
        var c = by[l.context] || (by[l.context] = { plays: 0, moods: {}, songs: {} });
        c.plays += p;
        c.moods[l.mood] = (c.moods[l.mood] || 0) + p;
        var k = l.song_id;
        if (!c.songs[k]) c.songs[k] = { title: l.title, plays: 0 };
        c.songs[k].plays += p;
    });
    var tags = Object.keys(by).sort(function(a, b) { return by[b].plays - by[a].plays; }).slice(0, 6);
    if (!tags.length) { box.hidden = true; return; }
    var top = function(o, f) { return Object.keys(o).sort(function(a, b) { return (f ? o[b][f] : o[b]) - (f ? o[a][f] : o[a]); })[0]; };
    var icons = {};
    MoodFX.CONTEXTS.forEach(function(c) { icons[c[0]] = c[1]; });
    box.hidden = false;
    box.innerHTML = '<div class="stats-card-title">what you play while…</div>' +
        tags.map(function(t) {
            var c = by[t], mood = top(c.moods), song = c.songs[top(c.songs, 'plays')];
            return '<div class="ctx-row">' +
                '<span class="ctx-row-tag">' + MoodFX.icon(icons[t] || 'note') + MoodFX.esc(t) + '</span>' +
                '<span class="ctx-row-mood" style="--mc:' + getMoodColor(mood) + '">' + MoodFX.esc(mood) + '</span>' +
                '<span class="ctx-row-song" title="' + MoodFX.esc(song.title) + '">' + MoodFX.esc(song.title) + '</span>' +
            '</div>';
        }).join('');
}
    var tags = Object.keys(by).sort(function(a, b) { return by[b].plays - by[a].plays; }).slice(0, 6);
    if (!tags.length) { box.hidden = true; return; }
    var top = function(o, f) { return Object.keys(o).sort(function(a, b) { return (f ? o[b][f] : o[b]) - (f ? o[a][f] : o[a]); })[0]; };
    var icons = {};
    MoodFX.CONTEXTS.forEach(function(c) { icons[c[0]] = c[1]; });
    box.hidden = false;
    box.innerHTML = '<div class="stats-card-title">what you play while…</div>' +
        tags.map(function(t) {
            var c = by[t], mood = top(c.moods), song = c.songs[top(c.songs, 'plays')];
            return '<div class="ctx-row">' +
                '<span class="ctx-row-tag">' + MoodFX.icon(icons[t] || 'note') + MoodFX.esc(t) + '</span>' +
                '<span class="ctx-row-mood" style="--mc:' + getMoodColor(mood) + '">' + MoodFX.esc(mood) + '</span>' +
                '<span class="ctx-row-song" title="' + MoodFX.esc(song.title) + '">' + MoodFX.esc(song.title) + '</span>' +
            '</div>';
        }).join('');
}