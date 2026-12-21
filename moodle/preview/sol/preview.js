// Stands in for Moodle and the Sol service on the preview page. Nothing here ships to Moodle.
(function () {
    var params = new URLSearchParams(location.search);
    var node = document.getElementById('ignite-sol-data');
    var data = JSON.parse(node.textContent);
    if (params.get('page') === 'assign') {
        data.assignment = true;
        data.hassubmission = true;
    }
    data.acknowledged = params.get('seen') === '1';
    if (params.get('dir') === 'rtl') {
        document.documentElement.dir = 'rtl';
    }
    if (params.get('limit')) {
        // What students see when staff have set a number of messages a day.
        data.remaining = parseInt(params.get('limit'), 10);
    }
    node.textContent = JSON.stringify(data);

    var remaining = data.remaining;
    var hints = ['Read the last line again. How does Maya feel?', 'Try starting with "I feel..." and then say what you need.',
        'Here is a similar one. Ali borrowed a book. You could say: "I feel worried when my book is away. Please bring it on Monday."'];
    window.solRequests = [];

    function answer(args) {
        var reply = {status: 'ok', answer: '', strength: '', improve: '', question: '', concern: 'none', thread: 41, remaining: remaining, help: []};
        var words = args.message.toLowerCase();
        if (args.mode === 'translate' && !args.language) {
            reply.status = 'needslanguage';
            return reply;
        }
        if (words.indexOf('homework answers') !== -1) {
            reply.status = 'refused';
            return reply;
        }
        if (remaining > 0) {
            remaining -= 1;
        }
        reply.remaining = remaining;
        if (args.mode === 'draft') {
            reply.strength = 'You said clearly how Maya feels.';
            reply.improve = 'Add what Maya needs from Sam, and by when.';
            reply.question = 'What could Maya do if Sam says no?';
        } else if (args.mode === 'stuck') {
            reply.answer = hints[args.hintlevel - 1];
        } else if (args.mode === 'summary') {
            reply.answer = 'Maya lent Sam her hoodie and he has not given it back. The lesson asks what she could say to set a boundary kindly.';
        } else if (args.mode === 'translate') {
            reply.answer = 'حد وہ لکیر ہے جو آپ اپنے وقت، احساسات اور چیزوں کی حفاظت کے لیے کھینچتے ہیں۔';
        } else if (args.mode !== 'ask') {
            reply.answer = 'A boundary is like a fence around your garden. It shows people where your space begins.';
        } else if (words.indexOf('sad') !== -1) {
            reply.answer = 'I am sorry you feel this way. You deserve help from a person who can be with you.';
            reply.concern = 'support';
            reply.help = data.help;
        } else if (words.indexOf('html') !== -1) {
            reply.answer = '<img src=x onerror="window.solBroken=1"> **not bold**';
        } else {
            reply.answer = 'Good question! Think about how Maya feels, and what she needs from Sam.';
        }
        return reply;
    }

    window.fetch = function (url, options) {
        var request = JSON.parse(options.body)[0];
        window.solRequests.push(request);
        return new Promise(function (resolve, reject) {
            setTimeout(function () {
                if (request.methodname === 'local_ignite_sol_ask' && request.args.message.toLowerCase().indexOf('offline') !== -1) {
                    reject(new TypeError('offline'));
                    return;
                }
                var result = request.methodname === 'local_ignite_sol_acknowledge' ? true : answer(request.args);
                resolve({ok: true, json: function () {
                    return Promise.resolve([{error: false, data: result}]);
                }});
            }, 200);
        });
    };
})();