/* pdf-export.js — adds a "Download An Ember Spark Light" button at the bottom of the page
   and builds the PDF in the browser. Needs: text.json, svg.json, svgs/*.svg, logo.svg */
(function () {
    "use strict";

    var JSPDF_URL = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
    var FILE_NAME = "An Ember Spark Light.pdf";
    var LOGO_URL = "logo.svg";
    var LOGO2_URL = "logo2.svg";
    var LOGO3_URL = "logo3.svg";
    var SHOW_CAPTIONS = true; // set false to show only the artwork on each SVG page

    // Page look (matches the dark site). Change to white/black for a print-friendly PDF.
    // var BG = [0, 0, 0], FG = [238, 242, 246], SOFT = [170, 176, 196];
    var BG = [255, 255, 255], FG = [0, 0, 0], SOFT = [0, 0, 0];

    var PW = 210, PH = 297, M = 30, W = PW - 2 * M;
    var PT = 0.3528; // mm per point

    /* ---------- button ---------- */
    var style = document.createElement("style");
    style.textContent =
        ".pdf-dl-wrap{position:relative;z-index:2;text-align:center;padding:0 16px 120px}" +
        ".pdf-dl-btn{font:500 0.95rem var(--sans,Inter,sans-serif);color:#eef2f6;padding:14px 28px;" +
        "border-radius:999px;border:1px solid rgba(210,205,230,.35);background:rgba(4,6,18,.75);" +
        "-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);cursor:pointer;transition:border-color .25s,background .25s}" +
        ".pdf-dl-btn:hover,.pdf-dl-btn:focus-visible{border-color:rgba(210,205,230,.8);background:rgba(20,24,42,.85);outline:none}" +
        ".pdf-dl-btn:disabled{opacity:.6;cursor:progress}";
    document.head.appendChild(style);

    var wrap = document.createElement("div");
    wrap.className = "pdf-dl-wrap";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pdf-dl-btn";
    btn.textContent = "Download An Ember Spark Light";
    wrap.appendChild(btn);
    document.body.appendChild(wrap);

    /* ---------- helpers ---------- */
    function loadScript(src) {
        return new Promise(function (res, rej) {
            if (window.jspdf) return res();
            var s = document.createElement("script");
            s.src = src; s.onload = res;
            s.onerror = function () { rej(new Error("Could not load the PDF library.")); };
            document.head.appendChild(s);
        });
    }

    // Built-in PDF fonts only cover Latin text; drop anything they can't draw.
    function clean(t) {
        return String(t).replace(/[^\u0000-\u00FF\u2018\u2019\u201C\u201D\u2013\u2014\u2026\u2022\u20AC\u2122\n]/g, "");
    }

    function getJSON(url) {
        return fetch(url).then(function (r) {
            if (!r.ok) throw new Error("Could not load " + url);
            return r.json();
        });
    }

    function sortedValues(data) {
        return Object.keys(data)
            .sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); })
            .map(function (k) { return data[k]; });
    }

    function rasterize(url, maxPx) {
        return new Promise(function (res, rej) {
            var img = new Image();
            img.onload = function () {
                var w = img.naturalWidth || 1000, h = img.naturalHeight || 1000;
                var s = (maxPx || 1600) / Math.max(w, h);
                var c = document.createElement("canvas");
                c.width = Math.round(w * s); c.height = Math.round(h * s);
                c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
                res({ data: c.toDataURL("image/png"), ratio: w / h });
            };
            img.onerror = function () { rej(new Error("Could not load " + url)); };
            img.src = url;
        });
    }

    function placeImage(doc, im, boxW, boxH, top) {
        var w = boxW, h = w / im.ratio;
        if (h > boxH) { h = boxH; w = h * im.ratio; }
        doc.addImage(im.data, "PNG", (PW - w) / 2, top, w, h);
        return top + h;
    }

    /* ---------- build ---------- */
    async function build() {
        await loadScript(JSPDF_URL);
        var doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
        var S = { y: 0, hook: null };

        function newPage(first) {
            if (!first) doc.addPage();
            doc.setFillColor(BG[0], BG[1], BG[2]);
            doc.rect(0, 0, PW, PH, "F");
            S.y = M;
        }
        function setf(style, size, color) {
            doc.setFont("times", style); doc.setFontSize(size); doc.setTextColor(color[0], color[1], color[2]);
        }
        function center(text, y, style, size, color) {
            setf(style, size, color);
            doc.text(doc.splitTextToSize(clean(text), W), PW / 2, y, { align: "center" });
        }
        // Large number with a thin rule and a small diamond, used on the first page of each entry
        function entryHeading(num) {
            var cx = PW / 2, y = 52;
            setf("italic", 44, FG);
            doc.text(num, cx, 40, { align: "center" });

            doc.setDrawColor(SOFT[0], SOFT[1], SOFT[2]);
            doc.setLineWidth(0.25);
            doc.line(cx - 24, y, cx - 5, y);
            doc.line(cx + 5, y, cx + 24, y);

            doc.setFillColor(SOFT[0], SOFT[1], SOFT[2]);
            doc.triangle(cx - 1.6, y, cx, y - 1.6, cx + 1.6, y, "F");
            doc.triangle(cx - 1.6, y, cx, y + 1.6, cx + 1.6, y, "F");

            S.y = 72;
        }
        function write(text, style, size, color, lhMul) {
            var lh = size * PT * (lhMul || 1.5);
            var lines = (setf(style, size, color), doc.splitTextToSize(clean(text), W));
            lines.forEach(function (l) {
                if (S.y + lh > PH - M) { newPage(); if (S.hook) S.hook(); }
                setf(style, size, color);
                doc.text(l, M, S.y);
                S.y += lh;
            });
        }

        btn.textContent = "Preparing… (loading content)";
        var results = await Promise.all([
            getJSON("text.json"),
            null, // svg.json disabled
            rasterize(LOGO_URL, 1200),
            getJSON("work.json"),
            rasterize(LOGO2_URL, 1200),
            getJSON("dream.json"),
            rasterize(LOGO3_URL, 1200)
        ]);
        var quotes = sortedValues(results[0]).filter(function (q) {
            return q && typeof q.quote === "string" && typeof q.date === "string";
        });
        var logo = results[2];
        var workItems = sortedValues(results[3]).filter(function (w) {
            return w && typeof w.title === "string" && w.title.trim().length > 0;
        });
        var logo2 = results[4];
        var dreamItems = sortedValues(results[5]).filter(function (d) {
            return d && typeof d === "object" && (
                (typeof d.date === "string" && d.date.trim()) ||
                (typeof d.time === "string" && d.time.trim()) ||
                (typeof d.content === "string" && d.content.trim())
            );
        });
        var logo3 = results[6];

        /* 1. Cover */
        newPage(true);
        // this below logo's size is a special case
        var logoBottom = placeImage(doc, logo, 40, 40, 95);
        center("An Ember Spark Light", logoBottom + 28, "italic", 32, FG);
        center(quotes.length + (quotes.length === 1 ? " experience" : " experiences"),
            logoBottom + 42, "normal", 13, SOFT);

        /* 2. Note to the reader */
        newPage();
        S.hook = null;
        center("A Note to the Reader", S.y + 10, "italic", 24, FG);
        S.y += 32;
        var paras = document.querySelectorAll(".note-body p");
        paras.forEach(function (p) {
            write(p.textContent.replace(/\s+/g, " ").trim(), "normal", 11.5, FG, 1.6);
            S.y += 6;
        });

        /* 3a. Entries — one (or more) pages each, numbered */
        for (var i = 0; i < quotes.length; i++) {
            btn.textContent = "Preparing… entry " + (i + 1) + " of " + quotes.length;
            await new Promise(function (r) { setTimeout(r, 0); }); // let the label repaint
            var item = quotes[i], num = String(i + 1);

            S.hook = (function (n) {
                return function () { center(n, 28, "normal", 20, SOFT); S.y = 45; };
            })(num);

            newPage();
            entryHeading(num);

            var hasStory = typeof item.story === "string" && item.story.trim().length > 0;
            if (hasStory) { write(item.story, "normal", 12, FG, 1.6); S.y += 4; }

            // thin line, then date, then the quote in italics with quote marks
            if (S.y + 40 > PH - M) { newPage(); S.hook(); }
            S.y += 6;
            doc.setDrawColor(SOFT[0], SOFT[1], SOFT[2]);
            doc.setLineWidth(0.2);
            doc.line(M, S.y, PW - M, S.y);
            S.y += 8;
            write(item.date, "normal", 10, SOFT, 1.5);
            S.y += 3;
            write("\u201C" + item.quote + "\u201D", "italic", 13, FG, 1.6);
        }
        S.hook = null;

        /* 3b. Path section divider (with logo2.svg) */
        newPage();
        var logo2Bottom = placeImage(doc, logo2, 60, 60, 80);
        center("The Path of the Righteous", logo2Bottom + 28, "italic", 32, FG);
        center(workItems.length + (workItems.length === 1 ? " entry" : " entries"),
            logo2Bottom + 42, "normal", 13, SOFT);

        /* 3c. Path entries — one (or more) pages each, numbered */
        for (var k = 0; k < workItems.length; k++) {
            btn.textContent = "Preparing… work " + (k + 1) + " of " + workItems.length;
            await new Promise(function (r) { setTimeout(r, 0); });
            var workItem = workItems[k], workNum = String(k + 1);

            S.hook = (function (n) {
                return function () { center(n, 28, "normal", 20, SOFT); S.y = 45; };
            })(workNum);

            newPage();
            entryHeading(workNum);

            write(workItem.title, "bold", 15, FG, 1.4);
            S.y += 6;

            if (typeof workItem.content === "string" && workItem.content.trim().length > 0) {
                write(workItem.content, "normal", 12, FG, 1.6);
            }
        }
        S.hook = null;

        /* 4a. Section divider (no logo) */
        // newPage();
        // var h = document.querySelector(".svg-section .masthead h1");
        // var sub = document.getElementById("svg-count");
        // center(h ? h.textContent.trim() : "A Reassurance of a Better Life", PH / 2 - 6, "italic", 28, FG);
        // center(sub ? sub.textContent.trim() : "Observation & Imagination", PH / 2 + 10, "normal", 13, SOFT);

        /* 4b. Artworks: one per page */
        // for (var j = 0; j < artworks.length; j++) {
        //     btn.textContent = "Preparing… artwork " + (j + 1) + " of " + artworks.length;
        //     var im = await rasterize("svgs/" + encodeURIComponent(artworks[j].name), 1600);
        //     newPage();
        //     var bottom = placeImage(doc, im, W + 10, SHOW_CAPTIONS ? 150 : 200, SHOW_CAPTIONS ? 40 : 45);
        //     if (SHOW_CAPTIONS && artworks[j].text.trim()) {
        //         S.y = bottom + 14;
        //         write(artworks[j].text, "italic", 11, SOFT, 1.5);
        //     }
        // }
        
        /* 5a. Support from Beyond divider */
        /* 5b. Support from Beyond divider (with logo3.png) */
        newPage();
        var logo3Bottom = placeImage(doc, logo3, 60, 60, 80);
        center("Support from Beyond", logo3Bottom + 28, "italic", 32, FG);
        center(dreamItems.length + (dreamItems.length === 1 ? " moment" : " moments"),
            logo3Bottom + 42, "normal", 13, SOFT);

        /* 5b. Support from Beyond entries — one (or more) pages each, numbered */
        for (var d = 0; d < dreamItems.length; d++) {
            btn.textContent = "Preparing… moment " + (d + 1) + " of " + dreamItems.length;
            await new Promise(function (r) { setTimeout(r, 0); });
            var dreamItem = dreamItems[d], dreamNum = String(d + 1);

            S.hook = (function (n) {
                return function () { center(n, 28, "normal", 20, SOFT); S.y = 45; };
            })(dreamNum);

            newPage();
            entryHeading(dreamNum);

            if (typeof dreamItem.time === "string" && dreamItem.time.trim()) {
                write(dreamItem.time.trim(), "normal", 10, SOFT, 1.4);
            }
            if (typeof dreamItem.date === "string" && dreamItem.date.trim()) {
                write(dreamItem.date.trim(), "normal", 10, SOFT, 1.4);
            }
            S.y += 8;

            if (typeof dreamItem.content === "string" && dreamItem.content.trim()) {
                write(dreamItem.content, "normal", 12, FG, 1.6);
            }
        }
        S.hook = null;

        /* 6. Thank you */
        newPage();
        center("Thank you", PH / 2, "italic", 32, FG);

        btn.textContent = "Saving…";
        doc.save(FILE_NAME);
    }

    btn.addEventListener("click", function () {
        var label = "Download An Ember Spark Light";
        btn.disabled = true;
        build().catch(function (e) {
            console.error("PDF export failed:", e);
            alert("Could not create the PDF: " + e.message);
        }).then(function () {
            btn.disabled = false;
            btn.textContent = label;
        });
    });
})();