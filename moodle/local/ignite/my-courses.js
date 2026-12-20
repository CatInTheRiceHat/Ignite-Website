/* Home's course trails: bring the stop the learner is at into view, and mark a trail that runs on past an edge. */
(function () {
    'use strict';
    Array.prototype.forEach.call(document.querySelectorAll('[data-region="ignite-trail"]'), function (trail) {
        var stops = trail.querySelector('.ignite-trail__stops');
        var here = trail.querySelector('.is-here');
        if (!stops) { return; }

        /** Which edges have more of the trail beyond them. Right-to-left pages scroll with negative numbers. */
        function edges() {
            var gone = Math.abs(stops.scrollLeft);
            var left = stops.scrollWidth - stops.clientWidth - gone;
            trail.setAttribute('data-more', (gone > 4 ? 'start ' : '') + (left > 4 ? 'end' : ''));
        }

        if (here) {
            var stop = here.getBoundingClientRect();
            var view = stops.getBoundingClientRect();
            stops.scrollLeft += stop.left + stop.width / 2 - (view.left + view.width / 2);
        }
        stops.addEventListener('scroll', edges, {passive: true});
        window.addEventListener('resize', edges);
        edges();
    });
})();
