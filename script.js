/* =========================================================
   script.js — یک فایل برای همه‌ی صفحه‌ها (index.html و jobs.html)
   هر بخش فقط وقتی اجرا می‌شود که عناصرش توی همان صفحه باشد،
   پس روی هیچ صفحه‌ای خطای «null» نمی‌گیرید.
   ========================================================= */


/* ===== ۱) اسلایدر دسته‌بندی‌ها (صفحه اصلی) ===== */
(function () {
    const categories = document.querySelector(".categories");
    const next = document.querySelector(".next");
    const prev = document.querySelector(".prev");

    if (!categories || !next || !prev) return;

    function updateArrows() {
        const maxScroll = categories.scrollWidth - categories.clientWidth;
        const position = Math.abs(categories.scrollLeft);

        prev.classList.toggle("is-hidden", position <= 1);
        next.classList.toggle("is-hidden", position >= maxScroll - 1);
    }

    next.addEventListener("click", () => categories.scrollBy({ left: -240, behavior: "smooth" }));
    prev.addEventListener("click", () => categories.scrollBy({ left: 240, behavior: "smooth" }));

    categories.addEventListener("scroll", updateArrows);
    window.addEventListener("resize", updateArrows);

    updateArrows();
})();


/* ===== ۲) لیست‌های کشویی قشنگ (فرم صفحه اصلی + شهرِ نوار جستجوی مشاغل) ===== */
function makeSelect(select) {
    if (select.classList.contains("cs-native")) return;

    const wrap = document.createElement("div");
    wrap.className = "cselect";
    wrap.dataset.for = select.id;

    const trigger = document.createElement("div");
    trigger.className = "cselect-btn";
    trigger.tabIndex = 0;
    trigger.setAttribute("role", "combobox");
    trigger.setAttribute("aria-expanded", "false");

    const icon = select.parentNode.querySelector("svg");

    if (icon) {
        trigger.appendChild(icon.cloneNode(true));
    }

    const selectedText = document.createElement("span");
    trigger.appendChild(selectedText);

    const list = document.createElement("ul");
    list.className = "cselect-list";
    list.setAttribute("role", "listbox");
    list.hidden = true;

    let active = select.selectedIndex;

    const items = [...select.options].map((opt, i) => {
        const li = document.createElement("li");
        li.className = "cselect-item";
        li.setAttribute("role", "option");
        li.textContent = opt.textContent;

        // جلوی از دست رفتن فوکوس را می‌گیرد تا لیست قبل از کلیک بسته نشود
        li.addEventListener("mousedown", (e) => e.preventDefault());
        li.addEventListener("click", () => choose(i));

        list.appendChild(li);
        return li;
    });

    const sync = () => {
        trigger.textContent = select.options[select.selectedIndex].textContent;
        trigger.classList.toggle("is-placeholder", select.value === "all");
        items.forEach((li, i) => li.classList.toggle("is-selected", i === select.selectedIndex));
    };

    const setActive = (i) => {
        active = Math.max(0, Math.min(items.length - 1, i));
        items.forEach((li, idx) => li.classList.toggle("is-active", idx === active));
        items[active].scrollIntoView({ block: "nearest" });
    };

    const open = () => {
        wrap.classList.add("is-open");
        list.hidden = false;
        trigger.setAttribute("aria-expanded", "true");
        setActive(select.selectedIndex);
    };

    const close = () => {
        wrap.classList.remove("is-open");
        list.hidden = true;
        trigger.setAttribute("aria-expanded", "false");
    };

    function choose(i) {
        select.selectedIndex = i;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        sync();
        close();
        trigger.focus();
    }

    trigger.addEventListener("click", () => (wrap.classList.contains("is-open") ? close() : open()));

    trigger.addEventListener("keydown", (e) => {
        const isOpen = wrap.classList.contains("is-open");

        if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            if (!isOpen) return open();
            if (e.key === "ArrowDown") setActive(active + 1);
            else if (e.key === "ArrowUp") setActive(active - 1);
            else choose(active);
        } else if (e.key === "Escape") {
            close();
        }
    });

    trigger.addEventListener("blur", close);
    document.addEventListener("click", (e) => {
        if (!wrap.contains(e.target)) close();
    });

    // وقتی مقدار select از بیرون عوض شد (مثلاً بازنشانی یا لینک جستجو) متن را به‌روز کن
    select.addEventListener("cs-sync", sync);

    select.parentNode.insertBefore(wrap, select);
    wrap.append(select, trigger, list);
    select.classList.add("cs-native");
    sync();
}

document.querySelectorAll(
    ".job-search select, .jb-searchbar select, .jb-search-panel select, .career-page .filter-group select"
).forEach(makeSelect);


/* ===== ۳) جستجوی صفحه اصلی: بردن کاربر به صفحه مشاغل با همان فیلترها ===== */
(function () {
    const form = document.getElementById("jobSearchForm");
    if (!form) return;

    form.addEventListener("submit", (event) => {
        event.preventDefault();

        const params = new URLSearchParams();
        const keyword = document.getElementById("jobKeyword")?.value.trim();

        if (keyword) params.set("q", keyword);

        [["jobCategory", "category"], ["jobCity", "city"], ["jobType", "type"]].forEach(([id, key]) => {
            const value = document.getElementById(id)?.value;
            if (value && value !== "all") params.set(key, value);
        });

        const query = params.toString();
        window.location.href = "jobs.html" + (query ? "?" + query : "");
    });
})();


/* ===== ۴) صفحه مشاغل: فیلتر، جستجو، شهر، نمای لیستی (قلب در بخش پایین فایل مدیریت می‌شود) ===== */
(function () {
    const form = document.getElementById("jbFilters");
    if (!form) return;

    const query = document.getElementById("jbQuery");
    const minInput = document.getElementById("jbMin");
    const maxInput = document.getElementById("jbMax");
    const citySelect = document.getElementById("jobCity");
    const count = document.getElementById("jbCount");
    const empty = document.getElementById("jbEmpty");
    const grid = document.querySelector(".jb-grid");
    const cards = [...document.querySelectorAll(".jb-card")];

    // یکسان‌سازی حروف فارسی/عربی و نیم‌فاصله برای جستجو
    const norm = (text) =>
        text.toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, "").trim();

    const checked = (name) =>
        [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);

    // شهر کارت از همان خط «📍 شهر» خوانده می‌شود؛ «دورکاری» کارت‌های دورکار را پیدا می‌کند
    function matchCity(card, city, label) {
        if (city === "all") return true;
        if (city === "remote") return card.dataset.style === "remote";

        const pin = card.querySelector(".pin");
        return pin ? norm(pin.textContent) === label : false;
    }

    function apply() {
        const groups = ["category", "schedule", "employment", "style"].map((name) => [name, checked(name)]);

        const min = Number(minInput?.value) || 0;
        const max = Number(maxInput?.value) || Infinity;
        const word = norm(query?.value || "");
        const city = citySelect ? citySelect.value : "all";
        const cityLabel = citySelect ? norm(citySelect.options[citySelect.selectedIndex].text) : "";

        let shown = 0;

        cards.forEach((card) => {
            const salary = Number(card.dataset.salary);

            const ok =
                groups.every(([group, values]) => !values.length || values.includes(card.dataset[group])) &&
                salary >= min && salary <= max &&
                matchCity(card, city, cityLabel) &&
                (!word || norm(card.querySelector(".jb-role").textContent).includes(word));

            card.hidden = !ok;
            if (ok) shown++;
        });

        if (count) count.textContent = shown ? `${shown.toLocaleString("fa-IR")} شغل پیدا شد` : "شغلی پیدا نشد";
        if (empty) empty.hidden = shown !== 0;
    }

    form.addEventListener("input", apply);
    if (query) query.addEventListener("input", apply);
    if (citySelect) citySelect.addEventListener("change", apply);

    // دکمه‌ی جستجو و کلید Enter
    document.getElementById("jbSearchBtn")?.addEventListener("click", apply);
    query?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } });

    // دکمه‌ی بازنشانی: فیلترها + کلمه + شهر
    form.addEventListener("reset", () => {
        if (query) query.value = "";
        if (citySelect) {
            citySelect.value = "all";
            citySelect.dispatchEvent(new Event("cs-sync"));
        }
        setTimeout(apply);
    });

    // پر کردن فیلترها از لینکی که صفحه اصلی ساخته (?q=...&category=...&city=...&type=...)
    const params = new URLSearchParams(window.location.search);

    if (params.get("q") && query) query.value = params.get("q");

    const tick = (name, value) => {
        const box = form.querySelector(`input[name="${name}"][value="${value}"]`);
        if (box) box.checked = true;
    };

    if (params.get("category")) tick("category", params.get("category"));
    if (params.get("type")) tick("schedule", params.get("type") === "freelance" ? "project" : params.get("type"));

    if (params.get("city") && citySelect) {
        citySelect.value = params.get("city");
        citySelect.dispatchEvent(new Event("cs-sync"));
    }

    // فیلترهای کناری: هر گروه با کلیک روی عنوان (فلش) باز و بسته می‌شود
    form.querySelectorAll(".jb-group").forEach((group) => {
        const title = group.querySelector("h3");
        if (!title) return;

        const badge = document.createElement("span");
        badge.className = "jb-badge";
        title.appendChild(badge);

        const updateBadge = () => {
            const n = group.querySelectorAll("input:checked").length;
            badge.textContent = n ? n.toLocaleString("fa-IR") : "";
            badge.hidden = !n;
        };

        const setOpen = (open) => {
            group.classList.toggle("is-open", open);
            title.setAttribute("aria-expanded", String(open));
        };

        group.classList.add("is-collapsible");
        title.tabIndex = 0;
        title.setAttribute("role", "button");

        title.addEventListener("click", () => setOpen(!group.classList.contains("is-open")));
        title.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setOpen(!group.classList.contains("is-open"));
            }
        });

        form.addEventListener("change", updateBadge);
        form.addEventListener("reset", () => setTimeout(updateBadge));

        updateBadge();
        setOpen(group.querySelector("input:checked") !== null);   // اگر از لینک تیک خورده بود، باز بماند
    });

    // نمای کارتی / لیستی (اگر دکمه‌هایش توی HTML هست)
    document.querySelectorAll(".jb-view button").forEach((btn) =>
        btn.addEventListener("click", () => {
            if (grid) grid.classList.toggle("is-list", btn.dataset.view === "list");
            document.querySelectorAll(".jb-view button").forEach((b) => b.classList.toggle("is-on", b === btn));
        })
    );

    apply();
})();

/* =========================================================
   auth.js — ثبت‌نام و ورود (register.html و login.html)
   نسخه‌ی نمایشی: اطلاعات توی localStorage مرورگر می‌ماند.
   برای سایت واقعی باید به سرور (بک‌اند) وصل شود.
   ========================================================= */

const $ = (selector, root = document) => root.querySelector(selector);

const fa2en = (text) =>
    String(text)
        .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
        .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));

/* ایمیل یا موبایل را بررسی و یکدست می‌کند؛ اگر هیچ‌کدام نبود null برمی‌گرداند */
function normalizeId(raw) {
    const value = fa2en(raw).trim().replace(/[\s-]/g, "");

    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
        return { type: "email", value: value.toLowerCase() };
    }

    let mobile = value.replace(/^(\+98|0098)/, "0");
    if (/^9\d{9}$/.test(mobile)) mobile = "0" + mobile;
    if (/^09\d{9}$/.test(mobile)) return { type: "mobile", value: mobile };

    return null;
}

/* رمز را قبل از ذخیره هش می‌کند (فقط برای نمایشی بودن؛ نه امنیت واقعی) */
async function hashText(text) {
    if (window.crypto && crypto.subtle) {
        const buffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    let h = 0;
    for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
    return "x" + h;
}

const readUsers = () => {
    try { return JSON.parse(localStorage.getItem("jf_users")) || []; }
    catch { return []; }
};

const saveUsers = (users) => localStorage.setItem("jf_users", JSON.stringify(users));

function saveSession(user, remember) {
    const session = JSON.stringify({ id: user.id, name: user.name, role: user.role });
    (remember ? localStorage : sessionStorage).setItem("jf_session", session);
}

/* خطای زیر هر فیلد */
function setError(input, message) {
    const field = input.closest(".field");
    if (!field) return;

    field.classList.toggle("is-invalid", Boolean(message));
    field.querySelector(".field-error").textContent = message || "";
    input.setAttribute("aria-invalid", message ? "true" : "false");
}

function showMessage(form, text, type) {
    const box = $(".form-msg", form);
    box.textContent = text || "";
    box.className = "form-msg" + (text ? ` is-${type}` : "");
}

/* پاک شدن خطا وقتی کاربر دوباره تایپ می‌کند */
function watchInputs(form) {
    form.addEventListener("input", (e) => {
        if (e.target.matches("input")) {
            setError(e.target, "");
            showMessage(form, "");
        }
    });
}

/* چشم نمایش/مخفی کردن رمز */
document.addEventListener("click", (e) => {
    const eye = e.target.closest(".eye");
    if (!eye) return;

    const input = eye.parentElement.querySelector("input");
    const show = input.type === "password";

    input.type = show ? "text" : "password";
    eye.classList.toggle("is-on", show);
    eye.setAttribute("aria-label", show ? "پنهان کردن رمز عبور" : "نمایش رمز عبور");
});

const goHome = () => setTimeout(() => (window.location.href = "index.html"), 1100);


/* =========================================================
   register.js — ثبت‌نام دو مرحله‌ای (کاملاً مستقل از auth.js)
   فرمت ذخیره‌ی کاربر با login.html سازگار است (jf_users / jf_session)
   ========================================================= */
(function () {
    const form = document.getElementById("registerWizard");
    if (!form || form.dataset.wired) return;      // جلوی اجرای دوباره
    form.dataset.wired = "1";

    const $ = (selector, root = form) => root.querySelector(selector);

    /* ---------- ابزارها ---------- */
    const fa2en = (text) =>
        String(text)
            .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
            .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));

    function normalizeId(raw) {
        const value = fa2en(raw).trim().replace(/[\s-]/g, "");

        if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
            return { type: "email", value: value.toLowerCase() };
        }

        let mobile = value.replace(/^(\+98|0098)/, "0");
        if (/^9\d{9}$/.test(mobile)) mobile = "0" + mobile;
        if (/^09\d{9}$/.test(mobile)) return { type: "mobile", value: mobile };

        return null;
    }

    async function hashText(text) {
        if (window.crypto && crypto.subtle) {
            const buffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
            return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
        }
        let h = 0;
        for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
        return "x" + h;
    }

    const readUsers = () => {
        try { return JSON.parse(localStorage.getItem("jf_users")) || []; }
        catch { return []; }
    };
    const saveUsers = (users) => localStorage.setItem("jf_users", JSON.stringify(users));

    function saveSession(user, remember) {
        const session = JSON.stringify({ id: user.id, name: user.name, role: user.role });
        (remember ? localStorage : sessionStorage).setItem("jf_session", session);
    }

    function setError(input, message) {
        const field = input.closest(".field");
        if (!field) return;
        field.classList.toggle("is-invalid", Boolean(message));
        const small = field.querySelector(".field-error");
        if (small) small.textContent = message || "";
        input.setAttribute("aria-invalid", message ? "true" : "false");
    }

    // پیام کلی همیشه در پنلِ در حال نمایش نشان داده می‌شود
    function showMessage(text, type) {
        form.querySelectorAll(".form-msg").forEach((box) => { box.textContent = ""; box.className = "form-msg"; });
        if (!text) return;
        const box = $(".reg-pane:not([hidden]) .form-msg");
        box.textContent = text;
        box.className = "form-msg is-" + type;
    }

    /* ---------- داده‌ها ---------- */
    const PROVINCES = [
        "آذربایجان شرقی", "آذربایجان غربی", "اردبیل", "اصفهان", "البرز", "ایلام", "بوشهر", "تهران",
        "چهارمحال و بختیاری", "خراسان جنوبی", "خراسان رضوی", "خراسان شمالی", "خوزستان", "زنجان",
        "سمنان", "سیستان و بلوچستان", "فارس", "قزوین", "قم", "کردستان", "کرمان", "کرمانشاه",
        "کهگیلویه و بویراحمد", "گلستان", "گیلان", "لرستان", "مازندران", "مرکزی", "هرمزگان", "همدان", "یزد"
    ];

    const LISTS = {
        provinces: PROVINCES,
        majors: [
            "مهندسی کامپیوتر / فناوری اطلاعات", "مهندسی برق و الکترونیک", "مهندسی مکانیک",
            "مهندسی عمران و معماری", "مهندسی صنایع", "مدیریت و بازرگانی", "حسابداری و مالی", "اقتصاد",
            "حقوق", "روان‌شناسی", "علوم تربیتی و آموزش", "پزشکی و پیراپزشکی", "پرستاری",
            "گرافیک و هنر", "ادبیات و زبان", "علوم پایه (ریاضی، فیزیک، شیمی)", "علوم اجتماعی",
            "ارتباطات و رسانه", "گردشگری", "سایر"
        ],
        activities: [
            "آموزشی", "مالی و حسابداری", "بیمه", "گردشگری و هتلداری", "معماری و ساختمان",
            "فناوری اطلاعات", "بازاریابی و تبلیغات", "صنعت و تولید", "بازرگانی و فروش",
            "سلامت و درمان", "حمل‌ونقل و لجستیک", "رسانه و محتوا", "املاک و مستغلات",
            "غذا و رستوران", "خدمات و مشاوره", "سایر"
        ]
    };

    form.querySelectorAll("select[data-list]").forEach((select) => {
        select.innerHTML =
            `<option value="">${select.dataset.ph}</option>` +
            LISTS[select.dataset.list].map((p) => `<option>${p}</option>`).join("");
    });

    const f = {
        name: $("#fullName"),
        mobile: $("#mobile"),
        email: $("#email"),
        pass: $("#password"),
        confirm: $("#confirmPassword"),
        edu: $("#education"),
        major: $("#major"),
        sProvince: $("#seekerProvince"),
        eProvince: $("#employerProvince"),
        org: $("#orgName"),
        brand: $("#brandName"),
        activity: $("#activity"),
        website: $("#website"),
        terms: $("#terms"),
        remember: $("#remember")
    };

    /* ---------- منوی کشویی شیشه‌ای (برای همه‌ی select ها) ---------- */
    const normFa = (s) => (s || "").replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").toLowerCase().trim();

    function makeGlassSelect(select) {
        const wrap = document.createElement("div");
        wrap.className = "gsel";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "gsel-btn";
        btn.setAttribute("aria-haspopup", "listbox");
        btn.setAttribute("aria-expanded", "false");
        const label = document.createElement("span");
        btn.appendChild(label);

        const panel = document.createElement("div");
        panel.className = "gsel-list";
        panel.hidden = true;

        const placeholder = select.options[0].textContent;
        const opts = [...select.options].slice(1);

        // برای لیست‌های بلند، کادر جستجو هم می‌آید
        let search = null;
        if (opts.length > 8) {
            search = document.createElement("input");
            search.type = "text";
            search.className = "gsel-search";
            search.placeholder = "جستجو...";
            search.autocomplete = "off";
            panel.appendChild(search);
        }

        const ul = document.createElement("ul");
        ul.setAttribute("role", "listbox");
        panel.appendChild(ul);

        const none = document.createElement("div");
        none.className = "gsel-empty";
        none.textContent = "موردی پیدا نشد";
        none.hidden = true;
        panel.appendChild(none);

        let shown = [];
        let active = 0;

        const lis = opts.map((o, i) => {
            const li = document.createElement("li");
            li.className = "gsel-item";
            li.setAttribute("role", "option");
            li.textContent = o.textContent;
            li.addEventListener("click", () => choose(i));
            ul.appendChild(li);
            return li;
        });

        const sync = () => {
            label.textContent = select.value || placeholder;
            btn.classList.toggle("is-placeholder", !select.value);
            lis.forEach((li, i) => li.classList.toggle("is-selected", select.selectedIndex === i + 1));
        };

        const setActive = (n) => {
            if (!shown.length) return;
            active = (n + shown.length) % shown.length;
            lis.forEach((li) => li.classList.remove("is-active"));
            shown[active].classList.add("is-active");
            shown[active].scrollIntoView({ block: "nearest" });
        };

        const filter = (q) => {
            const w = normFa(q);
            shown = lis.filter((li) => {
                const ok = !w || normFa(li.textContent).includes(w);
                li.hidden = !ok;
                return ok;
            });
            none.hidden = shown.length > 0;
            setActive(0);
        };

        const isOpen = () => !panel.hidden;

        const open = () => {
            const r = btn.getBoundingClientRect();
            const below = window.innerHeight - r.bottom;
            wrap.classList.toggle("up", below < 320 && r.top > below);   // اگر پایین جا نبود، رو به بالا باز شود
            wrap.classList.add("is-open");
            panel.hidden = false;
            btn.setAttribute("aria-expanded", "true");
            if (search) search.value = "";
            filter("");
            const sel = lis.findIndex((li) => li.classList.contains("is-selected"));
            if (sel > -1) setActive(shown.indexOf(lis[sel]));
            if (search) search.focus({ preventScroll: true });
        };

        const close = () => {
            wrap.classList.remove("is-open");
            panel.hidden = true;
            btn.setAttribute("aria-expanded", "false");
        };

        function choose(i) {
            select.selectedIndex = i + 1;
            select.dispatchEvent(new Event("change", { bubbles: true }));
            sync();
            close();
            btn.focus();
        }

        const nav = (e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
            else if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                if (shown[active]) choose(lis.indexOf(shown[active]));
            }
            else if (e.key === "Escape") { e.preventDefault(); close(); btn.focus(); }
        };

        btn.addEventListener("click", () => (isOpen() ? close() : open()));
        btn.addEventListener("keydown", (e) => {
            if (!isOpen()) {
                if (["ArrowDown", "ArrowUp", " "].includes(e.key)) { e.preventDefault(); open(); }
                return;                                   // Enter در حالت بسته: می‌رود فیلد بعدی
            }
            nav(e);
        });

        if (search) {
            search.addEventListener("keydown", (e) => { e.stopPropagation(); nav(e); });
            search.addEventListener("input", (e) => { e.stopPropagation(); filter(search.value); });
        }

        // کلیک روی لیست (و اسکرول‌بار) فوکوس را نبرد
        panel.addEventListener("mousedown", (e) => { if (e.target !== search) e.preventDefault(); });
        wrap.addEventListener("focusout", (e) => { if (!wrap.contains(e.relatedTarget)) close(); });
        document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) close(); });

        select.classList.add("gsel-native");
        select.gsel = btn;
        select.insertAdjacentElement("afterend", wrap);
        wrap.append(btn, panel);
        sync();
    }

    form.querySelectorAll("select").forEach(makeGlassSelect);

    const panes = [...form.querySelectorAll(".reg-pane")];
    const groups = [...form.querySelectorAll(".reg-group")];
    const items = [...document.querySelectorAll("[data-step-item]")];
    const label2 = document.getElementById("step2Label");   // بیرون از <form> است، پس با $ پیدا نمی‌شد
    const role = () => $('input[name="role"]:checked').value;
    const currentPane = () => panes.find((p) => !p.hidden);

    /* ---------- مرحله‌ها ---------- */
    function syncRole() {
        const r = role();
        groups.forEach((g) => (g.hidden = g.dataset.roleGroup !== r));
        label2.textContent = "اطلاعات تکمیلی";   // هم برای کارجو، هم کارفرما
    }

    // فیلدهای قابل پر کردنِ پنل فعلی، به ترتیب
    const fieldsOf = (pane) =>
        [...pane.querySelectorAll("input:not([type=radio]), .gsel-btn")].filter((el) => el.offsetParent !== null && !el.closest(".gsel-list"));

    function showStep(n) {
        panes.forEach((p) => (p.hidden = Number(p.dataset.pane) !== n));
        items.forEach((it) => {
            const i = Number(it.dataset.stepItem);
            it.classList.toggle("is-active", i === n);
            it.classList.toggle("is-done", i < n);
        });
        showMessage("");
        const first = fieldsOf(panes[n - 1])[0];
        if (first) first.focus({ preventScroll: true });
    }

    function validate(list) {
        const bad = [];
        list.forEach(([input, message]) => {
            setError(input, message);
            if (message) bad.push(input);
        });
        if (bad.length) {
            showMessage("لطفاً موارد مشخص‌شده را اصلاح کن.", "error");
            (bad[0].gsel || bad[0]).focus();
        }
        return !bad.length;
    }

    function goNext() {
        const mobile = normalizeId(f.mobile.value);
        const email = normalizeId(f.email.value);
        const words = f.name.value.trim().split(/\s+/).filter(Boolean);

        const ok = validate([
            [f.name, words.length < 2 || f.name.value.trim().length < 5 ? "نام و نام خانوادگی را کامل وارد کن" : ""],
            [f.mobile, mobile && mobile.type === "mobile" ? "" : "شماره موبایل معتبر وارد کن (مثلاً 09123456789)"],
            [f.email, email && email.type === "email" ? "" : "ایمیل معتبر وارد کن"],
            [f.pass, f.pass.value.length < 8 ? "رمز عبور باید حداقل ۸ کاراکتر باشد" : ""],
            [f.confirm, !f.confirm.value || f.confirm.value !== f.pass.value ? "تکرار رمز با رمز عبور یکی نیست" : ""]
        ]);

        if (ok) showStep(2);
    }

    /* ---------- رویدادها ---------- */
    form.querySelectorAll('input[name="role"]').forEach((r) => r.addEventListener("change", syncRole));

    form.addEventListener("input", (e) => {
        if (e.target.matches("input")) { setError(e.target, ""); showMessage(""); }
    });
    form.addEventListener("change", (e) => {
        if (e.target.matches("select, #terms")) setError(e.target, "");
    });

    // چشم رمز: چشم خط‌خورده = رمز پنهان | چشم باز = رمز نمایان
    form.querySelectorAll(".eye").forEach((eye) => {
        const input = eye.parentElement.querySelector("input");
        const iconOpen = eye.querySelector(".eye-open");
        const iconOff = eye.querySelector(".eye-off");

        // وضعیت آیکون همیشه از روی نوع واقعی input ساخته می‌شود
        const paint = () => {
            const hidden = input.type === "password";
            iconOff.style.display = hidden ? "block" : "none";
            iconOpen.style.display = hidden ? "none" : "block";
            eye.classList.toggle("is-on", !hidden);
            eye.setAttribute("aria-label", hidden ? "نمایش رمز عبور" : "پنهان کردن رمز عبور");
        };

        eye.addEventListener("click", (e) => {
            e.stopPropagation();          // اگر auth.js هم لود شده بود، دوباره تغییرش ندهد
            input.type = input.type === "password" ? "text" : "password";
            paint();
        });

        paint();
    });

    $("#nextBtn").addEventListener("click", goNext);
    $("#backBtn").addEventListener("click", () => showStep(1));

    // Enter = رفتن به فیلد بعدی؛ در آخرین فیلد: مرحله بعد / ثبت نهایی
    form.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" || !e.target.matches("input:not([type=radio]), .gsel-btn")) return;
        e.preventDefault();

        const pane = currentPane();
        const list = fieldsOf(pane);
        const i = list.indexOf(e.target);

        if (i < list.length - 1) return list[i + 1].focus();

        if (pane.dataset.pane === "1") goNext();
        else form.requestSubmit();
    });

    /* ---------- ثبت نهایی ---------- */
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        if (!panes[0].hidden) return goNext();        // هنوز در مرحله ۱ است

        showMessage("");

        const r = role();
        const list = [];

        if (r === "seeker") {
            list.push(
                [f.edu, f.edu.value ? "" : "آخرین مقطع تحصیلی را انتخاب کن"],
                [f.major, f.major.value ? "" : "رشته‌ی تحصیلی را انتخاب کن"],
                [f.sProvince, f.sProvince.value ? "" : "استان محل سکونت را انتخاب کن"]
            );
        } else {
            const site = f.website.value.trim();
            const siteOk = !site || /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(site);
            list.push(
                [f.eProvince, f.eProvince.value ? "" : "استان را انتخاب کن"],
                [f.org, f.org.value.trim().length < 2 ? "نام مؤسسه یا سازمان را وارد کن" : ""],
                [f.brand, f.brand.value.trim().length < 2 ? "نام برند را وارد کن" : ""],
                [f.activity, f.activity.value ? "" : "زمینه‌ی فعالیت را انتخاب کن"],
                [f.website, siteOk ? "" : "آدرس وب‌سایت معتبر نیست"]
            );
        }
        list.push([f.terms, f.terms.checked ? "" : "برای ادامه باید قوانین را بپذیری"]);

        if (!validate(list)) return;

        const mobile = normalizeId(f.mobile.value).value;
        const email = normalizeId(f.email.value).value;

        const users = readUsers();
        if (users.some((u) => u.id === mobile || u.id === email)) {
            return showMessage("این ایمیل یا شماره قبلاً ثبت شده. وارد حسابت شو.", "error");
        }

        const button = $('button[type="submit"]');
        button.disabled = true;

        const base = {
            name: f.name.value.trim().replace(/\s+/g, " "),
            role: r,
            mobile,
            email,
            pass: await hashText(f.pass.value),
            profile:
                r === "seeker"
                    ? { education: f.edu.value, major: f.major.value.trim(), province: f.sProvince.value }
                    : {
                          province: f.eProvince.value,
                          organization: f.org.value.trim(),
                          brand: f.brand.value.trim(),
                          activity: f.activity.value.trim(),
                          website: f.website.value.trim()
                      }
        };

        // با هر دو (موبایل و ایمیل) می‌شود وارد شد
        users.push({ ...base, id: mobile }, { ...base, id: email });
        saveUsers(users);
        saveSession({ ...base, id: mobile }, f.remember.checked);

        showMessage("حساب شما ساخته شد. در حال انتقال...", "ok");
        setTimeout(() => (window.location.href = "index.html"), 1100);
    });

    // register.html?role=employer  →  گزینه‌ی کارفرما از قبل انتخاب شود
    const wantedRole = new URLSearchParams(location.search).get("role");
    if (wantedRole === "employer" || wantedRole === "seeker") {
        const radio = form.querySelector('input[name="role"][value="' + wantedRole + '"]');
        if (radio) radio.checked = true;
    }

    syncRole();
})();

(function () {
    const form = document.getElementById("registerForm");
    if (!form) return;

    const f = {
        first: $("#firstName", form),
        last: $("#lastName", form),
        company: $("#companyName", form),
        id: $("#identifier", form),
        pass: $("#password", form),
        confirm: $("#confirmPassword", form),
        terms: $("#terms", form)
    };

    const companyField = $("#companyField", form);
    const role = () => form.querySelector('input[name="role"]:checked').value;

    // کارفرما: فیلد نام شرکت نشان داده می‌شود
    form.querySelectorAll('input[name="role"]').forEach((radio) =>
        radio.addEventListener("change", () => {
            companyField.hidden = role() !== "employer";
            setError(f.company, "");
        })
    );

    watchInputs(form);
    f.terms.addEventListener("change", () => setError(f.terms, ""));

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        showMessage(form, "");

        const errors = [];
        const check = (input, message) => { setError(input, message); if (message) errors.push(input); };

        check(f.first, f.first.value.trim().length < 2 ? "نام را وارد کن" : "");
        check(f.last, f.last.value.trim().length < 2 ? "نام خانوادگی را وارد کن" : "");

        if (role() === "employer") {
            check(f.company, f.company.value.trim().length < 2 ? "نام شرکت را وارد کن" : "");
        }

        const id = normalizeId(f.id.value);
        check(f.id, id ? "" : "ایمیل یا شماره موبایل معتبر وارد کن (مثلاً 09123456789)");

        check(f.pass, f.pass.value.length < 8 ? "رمز عبور باید حداقل ۸ کاراکتر باشد" : "");
        check(f.confirm, f.confirm.value !== f.pass.value || !f.confirm.value ? "تکرار رمز با رمز عبور یکی نیست" : "");
        check(f.terms, f.terms.checked ? "" : "برای ادامه باید قوانین را بپذیری");

        if (errors.length) return errors[0].focus();

        const users = readUsers();
        if (users.some((u) => u.id === id.value)) {
            return showMessage(form, "این ایمیل یا شماره قبلاً ثبت شده. وارد حسابت شو.", "error");
        }

        const button = $(".auth-btn", form);
        button.disabled = true;

        const user = {
            id: id.value,
            name: `${f.first.value.trim()} ${f.last.value.trim()}`,
            role: role(),
            company: role() === "employer" ? f.company.value.trim() : "",
            pass: await hashText(f.pass.value)
        };

        users.push(user);
        saveUsers(users);
        saveSession(user, true);

        showMessage(form, "حساب شما ساخته شد. در حال انتقال...", "ok");
        goHome();
    });
})();


/* ===== ورود ===== */
(function () {
    const form = document.getElementById("loginForm");
    if (!form) return;

    const idInput = $("#identifier", form);
    const passInput = $("#password", form);
    const remember = $("#remember", form);

    watchInputs(form);

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        showMessage(form, "");

        const id = normalizeId(idInput.value);
        setError(idInput, id ? "" : "ایمیل یا شماره موبایل معتبر وارد کن");
        setError(passInput, passInput.value ? "" : "رمز عبور را وارد کن");

        if (!id) return idInput.focus();
        if (!passInput.value) return passInput.focus();

        const button = $(".auth-btn", form);
        button.disabled = true;

        const hashed = await hashText(passInput.value);
        const user = readUsers().find((u) => u.id === id.value && u.pass === hashed);

        if (!user) {
            button.disabled = false;
            return showMessage(form, "ایمیل/شماره یا رمز عبور اشتباه است.", "error");
        }

        saveSession(user, remember.checked);
        showMessage(form, "خوش آمدی! در حال انتقال...", "ok");
        goHome();
    });
})();


//////////////////////////////////////////////////////////////////
(() => {
    // اطلاعات نمونه فرصت‌های شغلی
    const careerData = {
        programming: [
            {
                id: 1,
                title: "برنامه‌نویس فرانت‌اند",
                company: "شرکت داده‌پردازان",
                city: "تهران",
                type: "remote",
                salary: 35000000,
                salaryLabel: "۳۰ تا ۴۰ میلیون تومان",
                description: "ما به دنبال برنامه‌نویس فرانت‌اند مسلط به HTML، CSS و JavaScript هستیم.",
                skills: "HTML، CSS، JavaScript، React"
            },
            {
                id: 2,
                title: "برنامه‌نویس بک‌اند",
                company: "توسعه وب نوین",
                city: "اصفهان",
                type: "onsite",
                salary: 45000000,
                salaryLabel: "۴۰ تا ۵۰ میلیون تومان",
                description: "توسعه و نگهداری سرویس‌های سمت سرور و طراحی API.",
                skills: "Node.js، Python، SQL"
            },
            {
                id: 3,
                title: "طراح و توسعه‌دهنده وب",
                company: "استودیو دیجیتال",
                city: "تهران",
                type: "hybrid",
                salary: 28000000,
                salaryLabel: "۲۵ تا ۳۰ میلیون تومان",
                description: "طراحی و پیاده‌سازی وب‌سایت‌های مدرن و واکنش‌گرا.",
                skills: "HTML، CSS، JavaScript"
            }
        ],

        marketing: [
            {
                id: 4,
                title: "کارشناس دیجیتال مارکتینگ",
                company: "آژانس تبلیغاتی آوا",
                city: "تهران",
                type: "hybrid",
                salary: 30000000,
                salaryLabel: "۲۵ تا ۳۵ میلیون تومان",
                description: "برنامه‌ریزی و اجرای کمپین‌های بازاریابی دیجیتال.",
                skills: "SEO، Google Ads، تحلیل داده"
            },
            {
                id: 5,
                title: "کارشناس تولید محتوا",
                company: "رسانه خلاق",
                city: "شیراز",
                type: "remote",
                salary: 22000000,
                salaryLabel: "۲۰ تا ۲۵ میلیون تومان",
                description: "تولید محتوای متنی و مدیریت محتوای شبکه‌های اجتماعی.",
                skills: "تولید محتوا، نویسندگی، شبکه اجتماعی"
            },
            {
                id: 6,
                title: "کارشناس فروش",
                company: "گروه تجاری سپهر",
                city: "تهران",
                type: "onsite",
                salary: 25000000,
                salaryLabel: "۲۰ تا ۳۰ میلیون تومان",
                description: "ارتباط با مشتریان و پیگیری فرایند فروش.",
                skills: "فروش، مذاکره، ارتباط با مشتری"
            }
        ],

        design: [
            {
                id: 7,
                title: "طراح گرافیک",
                company: "استودیو رنگین",
                city: "تهران",
                type: "hybrid",
                salary: 28000000,
                salaryLabel: "۲۵ تا ۳۰ میلیون تومان",
                description: "طراحی پوستر، بنر و محتوای بصری برای برندها.",
                skills: "Photoshop، Illustrator"
            },
            {
                id: 8,
                title: "طراح UI/UX",
                company: "فناوری آرتا",
                city: "اصفهان",
                type: "remote",
                salary: 40000000,
                salaryLabel: "۳۵ تا ۴۵ میلیون تومان",
                description: "طراحی تجربه کاربری و رابط کاربری محصولات دیجیتال.",
                skills: "Figma، UI، UX"
            },
            {
                id: 9,
                title: "طراح رابط کاربری",
                company: "وب‌سازان",
                city: "تهران",
                type: "onsite",
                salary: 32000000,
                salaryLabel: "۳۰ تا ۳۵ میلیون تومان",
                description: "طراحی صفحات وب و همکاری با تیم توسعه.",
                skills: "Figma، طراحی وب"
            }
        ],

        finance: [
            {
                id: 10,
                title: "حسابدار",
                company: "شرکت بازرگانی پارس",
                city: "تهران",
                type: "onsite",
                salary: 27000000,
                salaryLabel: "۲۵ تا ۳۰ میلیون تومان",
                description: "ثبت اسناد مالی و تهیه گزارش‌های حسابداری.",
                skills: "Excel، حسابداری، نرم‌افزار مالی"
            },
            {
                id: 11,
                title: "کارشناس مالی",
                company: "مجموعه اقتصادی آریا",
                city: "مشهد",
                type: "hybrid",
                salary: 35000000,
                salaryLabel: "۳۰ تا ۴۰ میلیون تومان",
                description: "تحلیل اطلاعات مالی و تهیه گزارش‌های مدیریتی.",
                skills: "Excel، تحلیل مالی"
            },
            {
                id: 12,
                title: "کمک حسابدار",
                company: "شرکت تجارت نو",
                city: "شیراز",
                type: "onsite",
                salary: 18000000,
                salaryLabel: "۱۵ تا ۲۰ میلیون تومان",
                description: "کمک در ثبت اسناد و انجام امور روزانه حسابداری.",
                skills: "Excel، حسابداری"
            }
        ],

        engineering: [
            {
                id: 13,
                title: "مهندس برق",
                company: "صنایع الکترونیک",
                city: "تهران",
                type: "onsite",
                salary: 38000000,
                salaryLabel: "۳۵ تا ۴۰ میلیون تومان",
                description: "طراحی و نظارت بر سیستم‌های الکتریکی.",
                skills: "مدارهای الکتریکی، AutoCAD"
            },
            {
                id: 14,
                title: "مهندس مکانیک",
                company: "صنعت گستر",
                city: "تبریز",
                type: "onsite",
                salary: 42000000,
                salaryLabel: "۴۰ تا ۴۵ میلیون تومان",
                description: "طراحی قطعات و بررسی فرایندهای تولید.",
                skills: "SolidWorks، طراحی صنعتی"
            },
            {
                id: 15,
                title: "کارشناس کنترل کیفیت",
                company: "تولیدی پیشرو",
                city: "اصفهان",
                type: "hybrid",
                salary: 30000000,
                salaryLabel: "۲۵ تا ۳۵ میلیون تومان",
                description: "بررسی کیفیت محصولات و تهیه گزارش‌های کنترل کیفیت.",
                skills: "کنترل کیفیت، استانداردها"
            }
        ],

        management: [
            {
                id: 16,
                title: "کارشناس منابع انسانی",
                company: "گروه کسب‌وکار آتیه",
                city: "تهران",
                type: "onsite",
                salary: 30000000,
                salaryLabel: "۲۵ تا ۳۵ میلیون تومان",
                description: "مدیریت فرایند جذب نیرو و امور منابع انسانی.",
                skills: "منابع انسانی، مصاحبه، ارتباطات"
            },
            {
                id: 17,
                title: "مدیر پروژه",
                company: "شرکت راهکار نو",
                city: "تهران",
                type: "hybrid",
                salary: 50000000,
                salaryLabel: "۴۵ تا ۵۵ میلیون تومان",
                description: "برنامه‌ریزی و مدیریت پروژه‌های سازمانی.",
                skills: "مدیریت پروژه، برنامه‌ریزی"
            }
        ],

        economics: [
            {
                id: 18,
                title: "تحلیلگر اقتصادی",
                company: "مرکز مطالعات اقتصادی",
                city: "تهران",
                type: "hybrid",
                salary: 40000000,
                salaryLabel: "۳۵ تا ۴۵ میلیون تومان",
                description: "تحلیل داده‌های اقتصادی و تهیه گزارش‌های تخصصی.",
                skills: "اقتصاد، Excel، تحلیل داده"
            },
            {
                id: 19,
                title: "کارشناس تحقیقات بازار",
                company: "گروه مشاوره بازار",
                city: "مشهد",
                type: "remote",
                salary: 28000000,
                salaryLabel: "۲۵ تا ۳۰ میلیون تومان",
                description: "بررسی بازار و تحلیل رفتار مصرف‌کنندگان.",
                skills: "تحقیقات بازار، تحلیل داده"
            }
        ],

        architecture: [
            {
                id: 20,
                title: "مهندس معمار",
                company: "دفتر معماری طرح نو",
                city: "تهران",
                type: "onsite",
                salary: 35000000,
                salaryLabel: "۳۰ تا ۴۰ میلیون تومان",
                description: "طراحی نقشه‌ها و ارائه طرح‌های معماری.",
                skills: "AutoCAD، Revit، طراحی"
            },
            {
                id: 21,
                title: "طراح داخلی",
                company: "استودیو فضا",
                city: "اصفهان",
                type: "hybrid",
                salary: 30000000,
                salaryLabel: "۲۵ تا ۳۵ میلیون تومان",
                description: "طراحی دکوراسیون داخلی فضاهای مسکونی و تجاری.",
                skills: "3D Max، AutoCAD"
            }
        ],

        education: [
            {
                id: 22,
                title: "مدرس زبان انگلیسی",
                company: "آموزشگاه دانش",
                city: "تهران",
                type: "hybrid",
                salary: 22000000,
                salaryLabel: "۲۰ تا ۲۵ میلیون تومان",
                description: "تدریس زبان انگلیسی به زبان‌آموزان.",
                skills: "زبان انگلیسی، تدریس"
            },
            {
                id: 23,
                title: "کارشناس آموزش",
                company: "موسسه آموزشی فردا",
                city: "شیراز",
                type: "onsite",
                salary: 25000000,
                salaryLabel: "۲۰ تا ۳۰ میلیون تومان",
                description: "برنامه‌ریزی دوره‌های آموزشی و ارزیابی عملکرد.",
                skills: "آموزش، برنامه‌ریزی"
            }
        ],

        photography: [
            {
                id: 24,
                title: "عکاس تبلیغاتی",
                company: "استودیو تصویر",
                city: "تهران",
                type: "onsite",
                salary: 30000000,
                salaryLabel: "۲۵ تا ۳۵ میلیون تومان",
                description: "عکاسی از محصولات و آماده‌سازی تصاویر تبلیغاتی.",
                skills: "عکاسی، نورپردازی، Photoshop"
            },
            {
                id: 25,
                title: "تدوینگر ویدئو",
                company: "رسانه تصویر نو",
                city: "اصفهان",
                type: "remote",
                salary: 28000000,
                salaryLabel: "۲۵ تا ۳۰ میلیون تومان",
                description: "تدوین ویدئوهای تبلیغاتی و محتوای شبکه‌های اجتماعی.",
                skills: "Premiere، After Effects"
            }
        ],

        other: [
            {
                id: 26,
                title: "کارشناس پشتیبانی",
                company: "شرکت ارتباط نو",
                city: "تهران",
                type: "onsite",
                salary: 20000000,
                salaryLabel: "۱۸ تا ۲۲ میلیون تومان",
                description: "پاسخ‌گویی به مشتریان و پیگیری درخواست‌های پشتیبانی.",
                skills: "ارتباط با مشتری، حل مسئله"
            },
            {
                id: 27,
                title: "منشی و مسئول دفتر",
                company: "مجموعه اداری پارس",
                city: "مشهد",
                type: "onsite",
                salary: 18000000,
                salaryLabel: "۱۵ تا ۲۰ میلیون تومان",
                description: "انجام امور اداری و هماهنگی جلسات.",
                skills: "Word، Excel، امور اداری"
            }
        ]
    };

    // عناصر صفحه
    const page = document.querySelector('[data-page="career"]');

    if (!page) return;

    const category = page.dataset.category;
    const jobsList = document.getElementById("jobs-list");
    const searchInput = document.getElementById("job-search");
    const searchButton = document.getElementById("search-btn");
    const jobType = document.getElementById("job-type");
    const salarySort = document.getElementById("salary-sort");
    const resetButton = document.getElementById("reset-filters");
    const jobCount = document.getElementById("job-count");
    const emptyMessage = document.getElementById("empty-message");

    if (!jobsList) return;

    const jobs = careerData[category] || [];
    const favorites = new Set(
        JSON.parse(localStorage.getItem("careerFavorites") || "[]")
    );

    // ساخت پنجره جزئیات و درخواست شغل
    const modal = document.createElement("div");
    modal.className = "career-modal";
    modal.innerHTML = `
        <div class="career-modal-content">
            <button class="career-modal-close" type="button">×</button>
            <div id="career-modal-body"></div>
        </div>
    `;
    document.body.appendChild(modal);

    const modalBody = modal.querySelector("#career-modal-body");

    function openModal(content) {
        modalBody.innerHTML = content;
        modal.classList.add("active");
        document.body.style.overflow = "hidden";
    }

    function closeModal() {
        modal.classList.remove("active");
        document.body.style.overflow = "";
    }

    modal.querySelector(".career-modal-close").addEventListener("click", closeModal);

    modal.addEventListener("click", (event) => {
        if (event.target === modal) closeModal();
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeModal();
    });

    // نوع همکاری به فارسی
    function getTypeName(type) {
        const types = {
            onsite: "حضوری",
            remote: "دورکاری",
            hybrid: "ترکیبی"
        };

        return types[type] || type;
    }

    // نمایش کارت‌های شغلی
    function renderJobs(list) {
        jobsList.innerHTML = "";

        if (jobCount) {
            jobCount.textContent = `${list.length} فرصت شغلی پیدا شد`;
        }

        if (emptyMessage) {
            emptyMessage.style.display = list.length ? "none" : "block";
        }

        if (!list.length) {
            jobsList.innerHTML = `
                <div class="career-no-result">
                    <p>متأسفانه شغلی با این مشخصات پیدا نشد.</p>
                </div>
            `;
            return;
        }

        list.forEach((job) => {
            const isFavorite = favorites.has(job.id);

            const card = document.createElement("article");
            card.className = "career-job-card";

            card.innerHTML = `
                <div class="career-job-top">
                    <div class="career-company-icon">J</div>

                    <button
                        class="career-favorite ${isFavorite ? "active" : ""}"
                        type="button"
                        data-favorite="${job.id}"
                        aria-label="افزودن به علاقه‌مندی‌ها"
                    >
                        ${isFavorite ? "♥" : "♡"}
                    </button>
                </div>

                <h3>${job.title}</h3>
                <p class="career-company">${job.company}</p>

                <div class="career-job-info">
                    <span>📍 ${job.city}</span>
                    <span>💼 ${getTypeName(job.type)}</span>
                </div>

                <p class="career-salary">
                    حقوق: ${job.salaryLabel}
                </p>

                <button
                    class="career-details-button"
                    type="button"
                    data-details="${job.id}"
                >
                    مشاهده جزئیات و درخواست
                </button>
            `;

            jobsList.appendChild(card);
        });
    }

    // جست‌وجو و فیلتر
    function filterJobs() {
        const searchText = searchInput
            ? searchInput.value.trim().toLowerCase()
            : "";

        const selectedType = jobType ? jobType.value : "all";
        const selectedSort = salarySort ? salarySort.value : "default";

        let filteredJobs = jobs.filter((job) => {
            const searchableText = `
                ${job.title}
                ${job.company}
                ${job.city}
                ${job.skills}
            `.toLowerCase();

            const matchesSearch = searchableText.includes(searchText);

            const matchesType =
                selectedType === "all" ||
                selectedType === "" ||
                job.type === selectedType;

            return matchesSearch && matchesType;
        });

        if (selectedSort === "low") {
            filteredJobs.sort((a, b) => a.salary - b.salary);
        }

        if (selectedSort === "high") {
            filteredJobs.sort((a, b) => b.salary - a.salary);
        }

        renderJobs(filteredJobs);
    }

    // ذخیره و حذف علاقه‌مندی
    function toggleFavorite(id) {
        if (favorites.has(id)) {
            favorites.delete(id);
        } else {
            favorites.add(id);
        }

        localStorage.setItem(
            "careerFavorites",
            JSON.stringify([...favorites])
        );

        filterJobs();
    }

    // نمایش جزئیات شغل
    function showJobDetails(id) {
        const job = jobs.find((item) => item.id === id);

        if (!job) return;

        openModal(`
            <h2>${job.title}</h2>

            <p><strong>شرکت:</strong> ${job.company}</p>
            <p><strong>شهر:</strong> ${job.city}</p>
            <p><strong>نوع همکاری:</strong> ${getTypeName(job.type)}</p>
            <p><strong>حقوق:</strong> ${job.salaryLabel}</p>

            <h3>درباره موقعیت شغلی</h3>
            <p>${job.description}</p>

            <h3>مهارت‌های مورد نیاز</h3>
            <p>${job.skills}</p>

            <button
                class="career-apply-button"
                type="button"
                data-apply="${job.id}"
            >
                ارسال درخواست همکاری
            </button>
        `);
    }

    // فرم درخواست همکاری
    function showApplyForm(id) {
        const job = jobs.find((item) => item.id === id);

        if (!job) return;

        modalBody.innerHTML = `
            <h2>درخواست همکاری</h2>
            <p>ارسال درخواست برای موقعیت شغلی: ${job.title}</p>

            <form id="career-apply-form">
                <label>نام و نام خانوادگی</label>
                <input
                    type="text"
                    name="fullName"
                    placeholder="نام خود را وارد کنید"
                    required
                >

                <label>شماره تماس</label>
                <input
                    type="tel"
                    name="phone"
                    placeholder="09xxxxxxxxx"
                    pattern="09[0-9]{9}"
                    required
                >

                <label>ایمیل</label>
                <input
                    type="email"
                    name="email"
                    placeholder="example@email.com"
                    required
                >

                <label>ارسال رزومه</label>
                <input
                    type="file"
                    name="resume"
                    accept=".pdf,.doc,.docx"
                    required
                >

                <label>زمان پیشنهادی برای مصاحبه</label>
                <input
                    type="datetime-local"
                    name="interview"
                    required
                >

                <button type="submit" class="career-apply-button">
                    ثبت درخواست
                </button>
            </form>
        `;

        const form = modalBody.querySelector("#career-apply-form");

        form.addEventListener("submit", (event) => {
            event.preventDefault();

            const formData = new FormData(form);
            const fullName = formData.get("fullName");

            alert(
                `درخواست شما برای شغل ${job.title} ثبت آزمایشی شد.\n` +
                `نام متقاضی: ${fullName}`
            );

            closeModal();
            form.reset();
        });
    }

    // مدیریت کلیک‌ها
    jobsList.addEventListener("click", (event) => {
        const favoriteButton = event.target.closest("[data-favorite]");
        const detailsButton = event.target.closest("[data-details]");

        if (favoriteButton) {
            toggleFavorite(Number(favoriteButton.dataset.favorite));
        }

        if (detailsButton) {
            showJobDetails(Number(detailsButton.dataset.details));
        }
    });

    modalBody.addEventListener("click", (event) => {
        const applyButton = event.target.closest("[data-apply]");

        if (applyButton) {
            showApplyForm(Number(applyButton.dataset.apply));
        }
    });

    // اتصال فیلترها
    if (searchInput) {
        searchInput.addEventListener("input", filterJobs);
    }
    if (searchButton) {
        searchButton.addEventListener("click", filterJobs);
    }
    if (jobType) {
        jobType.addEventListener("change", filterJobs);
    }

    if (salarySort) {
        salarySort.addEventListener("change", filterJobs);
    }

    if (resetButton) {
        resetButton.addEventListener("click", () => {
            if (searchInput) searchInput.value = "";
            if (jobType) jobType.value = "all";
            if (salarySort) salarySort.value = "default";

            filterJobs();
        });
    }

    // نمایش اولیه آگهی‌ها
    renderJobs(jobs);
})();

const categoryPages = {
    "برنامه نویسی و IT": "programming.html",
    "بازاریابی و فروش": "marketing.html",
    "طراحی و گرافیک": "design.html",
    "مالی و حسابداری": "finance.html",
    "مهندسی": "engineering.html",
    "مدیریت و منابع انسانی": "management.html",
    "اقتصاد و مدیریت": "economics.html"
};

document.querySelectorAll(".category").forEach(card => {
    const title = card.querySelector("p")?.textContent
        .trim().replace(/\s+/g, " ");

    card.style.cursor = "pointer";

    card.addEventListener("click", () => {
        const page = categoryPages[title];

        if (page) {
            window.location.href = page;
        }
    });
});

/* جستجو و فیلتر دسته‌ی صفحه مقالات (articles.html) */
(function () {
    "use strict";

    var input = document.getElementById("arQuery");
    var btn   = document.getElementById("arSearchBtn");
    var count = document.getElementById("arCount");
    var title = document.getElementById("arTitle");
    var empty = document.getElementById("arEmpty");
    var head  = document.querySelector(".ar-head");
    var chips = Array.prototype.slice.call(document.querySelectorAll(".ar-chip"));
    var cards = Array.prototype.slice.call(document.querySelectorAll(".ar-card"));

    if (!input || !cards.length) return;

    var category = "all";

    function normalize(s) {
        return (s || "")
            .replace(/ي/g, "ی")
            .replace(/ك/g, "ک")
            .replace(/\u200c/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    }

    function toFa(n) {
        return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; });
    }

    var index = cards.map(function (el) {
        return { el: el, cat: el.dataset.cat, text: normalize(el.textContent) };
    });

    function apply() {
        var words = normalize(input.value).split(" ").filter(Boolean);
        var shown = 0;

        index.forEach(function (item) {
            var ok = (category === "all" || item.cat === category) &&
                     words.every(function (w) { return item.text.indexOf(w) !== -1; });
            item.el.hidden = !ok;
            if (ok) shown++;
        });

        var active = chips.filter(function (c) { return c.dataset.cat === category; })[0];
        if (title) {
            title.textContent = category === "all"
                ? "جدیدترین مقالات"
                : "مقاله‌های " + active.querySelector(".ar-chip-t").textContent;
        }
        if (count) count.textContent = toFa(shown) + " مقاله";
        if (empty) empty.hidden = shown !== 0;
    }

    input.addEventListener("input", apply);
    input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); apply(); }
    });
    if (btn) btn.addEventListener("click", apply);

    chips.forEach(function (chip) {
        chip.addEventListener("click", function () {
            category = chip.dataset.cat;
            chips.forEach(function (c) { c.classList.toggle("is-on", c === chip); });
            apply();
            if (head && head.scrollIntoView) head.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    });

    apply();
})();


/* article.js — فهرست مطالب صفحه‌ی مقاله: اسکرول نرم و برجسته شدن بخش فعلی */
(function () {
    "use strict";

    var links = Array.prototype.slice.call(document.querySelectorAll(".art-toc a"));
    var sections = links
        .map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); })
        .filter(Boolean);

    if (!links.length || !sections.length) return;

    function setActive(id) {
        links.forEach(function (a) {
            a.classList.toggle("is-active", a.getAttribute("href") === "#" + id);
        });
    }

    links.forEach(function (a) {
        a.addEventListener("click", function (e) {
            var target = document.getElementById(a.getAttribute("href").slice(1));
            if (!target) return;
            e.preventDefault();
            target.scrollIntoView({ behavior: "smooth", block: "start" });
            history.replaceState(null, "", a.getAttribute("href"));
            setActive(target.id);
        });
    });

    function onScroll() {
        var current = sections[0].id;
        var line = window.innerHeight * 0.3;

        sections.forEach(function (s) {
            if (s.getBoundingClientRect().top <= line) current = s.id;
        });

        if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) {
            current = sections[sections.length - 1].id;
        }
        setActive(current);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
})();
////////////////////////////////////////

/* ==================================================
   JOBFINDER - RESUME BUILDER
   صفحه اختصاصی رزومه ساز
================================================== */

(function () {

    "use strict";

    const folder = document.getElementById("resumeFolder");
    const startButton = document.getElementById("resumeStart");
    const builder = document.getElementById("resumeBuilder");
    const form = document.getElementById("resumeForm");
    const printButton = document.getElementById("resumePrint");

    // این کد فقط در صفحه رزومه ساز اجرا می‌شود
    if (!folder || !startButton || !builder || !form) return;

    /* رفتن به فیلد بعدی با Enter */
form.addEventListener("keydown", function (e) {

    if (e.key !== "Enter") return;

    // داخل کادرهای چندخطی Enter باید خط جدید ایجاد کند
    if (e.target.tagName === "TEXTAREA") return;

    // فقط برای فیلدهای ورودی
    if (e.target.tagName !== "INPUT") return;

    e.preventDefault();

    const inputs = Array.from(
        form.querySelectorAll(
            'input:not([type="hidden"]):not([disabled]), textarea:not([disabled])'
        )
    );

    const currentIndex = inputs.indexOf(e.target);

    if (currentIndex !== -1 && inputs[currentIndex + 1]) {
        inputs[currentIndex + 1].focus();
    }
}, true);

    /* ===== OPEN FOLDER ===== */

    function openResume() {

        folder.classList.add("is-open");

        builder.hidden = false;

        setTimeout(function () {

            builder.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        }, 350);

    }


    folder.addEventListener("click", openResume);

    folder.addEventListener("keydown", function (event) {

        if (event.key === "Enter" || event.key === " ") {

            event.preventDefault();

            openResume();

        }

    });

    startButton.addEventListener("click", openResume);


    /* ===== FIELD CONNECTIONS ===== */

    const fields = {

        resumeName: "cvName",
        resumeJob: "cvJob",
        resumePhone: "cvPhone",
        resumeEmail: "cvEmail",
        resumeCity: "cvCity",
        resumeAbout: "cvAbout",
        resumeEducation: "cvEducation",
        resumeExperience: "cvExperience",
        resumeLanguages: "cvLanguages"

    };


    /* ===== DEFAULT TEXTS ===== */

    const placeholders = {

        resumeName: "نام و نام خانوادگی",
        resumeJob: "عنوان شغلی شما",
        resumePhone: "شماره تماس",
        resumeEmail: "ایمیل",
        resumeCity: "شهر",
        resumeAbout: "معرفی حرفه‌ای شما اینجا نمایش داده می‌شود.",
        resumeEducation: "سوابق تحصیلی شما",
        resumeExperience: "سوابق کاری شما",
        resumeLanguages: "زبان‌های شما"

    };


    /* ===== LIVE PREVIEW ===== */

    function updateResume() {

        Object.entries(fields).forEach(function (item) {

            const input = document.getElementById(item[0]);
            const preview = document.getElementById(item[1]);

            const value = input.value.trim();

            preview.textContent = value || placeholders[item[0]];

        });


        // مهارت‌ها

        const skillsInput = document.getElementById("resumeSkills");

        const skills = skillsInput.value

            .split(/[،,؛;]/)

            .map(function (skill) {
                return skill.trim();
            })

            .filter(Boolean);


        const skillsContainer = document.getElementById("cvSkills");

        skillsContainer.replaceChildren();


        if (skills.length > 0) {

            skills.forEach(function (skill) {

                const tag = document.createElement("span");

                tag.textContent = skill;

                skillsContainer.appendChild(tag);

            });

        } else {

            const tag = document.createElement("span");

            tag.textContent = "مهارت‌های شما";

            skillsContainer.appendChild(tag);

        }


        // لینک نمونه کار

        const link = document.getElementById("resumeLink").value.trim();

        document.getElementById("cvLink").textContent = link;

    }


    /* ===== FORM INPUT ===== */

    form.addEventListener("input", updateResume);


    /* ===== RESET FORM ===== */

    form.addEventListener("reset", function () {

        setTimeout(updateResume, 0);

    });


    /* ===== PRINT AND PDF ===== */

    printButton.addEventListener("click", function () {

        const name = document.getElementById("resumeName").value.trim();

        if (!name) {

            alert("لطفاً ابتدا نام و نام خانوادگی خود را وارد کن.");

            document.getElementById("resumeName").focus();

            return;

        }

        updateResume();

        window.print();

    });


    // پیش‌نمایش اولیه

    updateResume();


})();


// ========================================
// JobFinder - نمایش ۴ شرکت باقی‌مانده
// ========================================

document.addEventListener("DOMContentLoaded", function () {

    const showMoreButton = document.getElementById("showMoreCompanies");

    // اگر صفحه، صفحه شرکت‌ها نباشد کاری انجام نده
    if (!showMoreButton) {
        return;
    }

    const extraCompanies = document.querySelectorAll(
        ".companies-directory-page .extra-company"
    );

    const companiesCount = document.getElementById("companiesCount");

    showMoreButton.addEventListener("click", function () {

        // نمایش فقط ۴ شرکت مخفی
        extraCompanies.forEach(function (company) {
            company.hidden = false;
        });

        // تغییر تعداد شرکت‌ها
        if (companiesCount) {
            companiesCount.textContent = "۱۰ شرکت از ۱۰ شرکت";
        }

        // مخفی کردن دکمه بعد از نمایش شرکت‌ها
        showMoreButton.hidden = true;

    });

});


/* =========================================================
   JF — هسته‌ی ورود، هدر و پروفایل (برای همه‌ی صفحه‌ها)
   - حساب‌ها: jf_users و jf_session  | ویرایش‌های پروفایل: jf_profiles
   ========================================================= */
const JF = (() => {
  const SESSION = 'jf_session', USERS = 'jf_users', PROFILES = 'jf_profiles';

  const read = (store, key, fallback) => {
    try { const v = JSON.parse(store.getItem(key)); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  };
  const readSession = () => read(sessionStorage, SESSION, null) || read(localStorage, SESSION, null);
  const readUsers = () => read(localStorage, USERS, []);
  const readProfiles = () => read(localStorage, PROFILES, {});

  const PROVINCES = [
    'آذربایجان شرقی', 'آذربایجان غربی', 'اردبیل', 'اصفهان', 'البرز', 'ایلام', 'بوشهر', 'تهران',
    'چهارمحال و بختیاری', 'خراسان جنوبی', 'خراسان رضوی', 'خراسان شمالی', 'خوزستان', 'زنجان',
    'سمنان', 'سیستان و بلوچستان', 'فارس', 'قزوین', 'قم', 'کردستان', 'کرمان', 'کرمانشاه',
    'کهگیلویه و بویراحمد', 'گلستان', 'گیلان', 'لرستان', 'مازندران', 'مرکزی', 'هرمزگان', 'همدان', 'یزد'
  ];
  const ACTIVITIES = [
    'آموزشی', 'مالی و حسابداری', 'بیمه', 'گردشگری و هتلداری', 'معماری و ساختمان',
    'فناوری اطلاعات', 'بازاریابی و تبلیغات', 'صنعت و تولید', 'بازرگانی و فروش',
    'سلامت و درمان', 'حمل‌ونقل و لجستیک', 'رسانه و محتوا', 'املاک و مستغلات',
    'غذا و رستوران', 'خدمات و مشاوره', 'سایر'
  ];

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const profilePage = (role) => (role === 'employer' ? 'profile-employer.html' : 'profile-seeker.html');

  // همان هش ثبت‌نام/ورود
  async function hash(text) {
    if (window.crypto && crypto.subtle) {
      const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 0;
    for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
    return 'x' + h;
  }

  // رکوردهای حساب این کاربر (با موبایل و ایمیل)
  const mine = (list, u) => list.filter((x) =>
    x.id === u.mobile || (u.email && x.id === u.email) || (u.mobile && x.mobile === u.mobile));

  return {
    PROVINCES, ACTIVITIES, esc, profilePage,

    get() {
      const s = readSession();
      if (!s) return null;
      const rec = readUsers().find((x) => x.id === s.id);
      if (!rec) return null;

      const isMail = String(rec.id).includes('@');
      const mobile = rec.mobile || (isMail ? '' : rec.id);
      const email = rec.email || (isMail ? rec.id : '');
      const key = mobile || rec.id;
      const p = rec.profile || {};

      const fromSignup = rec.role === 'employer'
        ? { city: p.province, org: p.organization, brand: p.brand, activity: p.activity, website: p.website }
        : { degree: p.education, major: p.major, city: p.province };

      return Object.assign({}, fromSignup, { name: rec.name }, readProfiles()[key] || {},
        { role: rec.role, mobile, email, _key: key });
    },

    save(u) {
      const key = u && u._key;
      if (!key) return;

      const extra = {};
      Object.keys(u).forEach((k) => { if (!['role', 'mobile', 'email', '_key'].includes(k)) extra[k] = u[k]; });
      const all = readProfiles();
      all[key] = extra;
      try { localStorage.setItem(PROFILES, JSON.stringify(all)); }
      catch (e) { return false; }

      if (u.name) {
        const list = readUsers();
        list.forEach((x) => { if (x.mobile === key || x.id === key) x.name = u.name; });
        localStorage.setItem(USERS, JSON.stringify(list));
        [sessionStorage, localStorage].forEach((st) => {
          const s = read(st, SESSION, null);
          if (!s) return;
          const rec = list.find((x) => x.id === s.id);
          if (rec && (rec.mobile === key || rec.id === key)) { s.name = u.name; st.setItem(SESSION, JSON.stringify(s)); }
        });
      }
      return true;
    },

    label(u) {
      if (!u) return 'کاربر';
      if (u.role === 'employer') return u.brand || u.org || u.name || 'کارفرما';
      return u.name || 'کاربر';
    },

    /* عکس انتخاب‌شده را مربع و کوچک می‌کند و به dataURL برمی‌گرداند */
    readPhoto(file) {
      return new Promise((resolve, reject) => {
        if (!file || !file.type.startsWith('image/')) return reject(new Error('type'));
        if (file.size > 5 * 1024 * 1024) return reject(new Error('size'));
        const fr = new FileReader();
        fr.onerror = () => reject(new Error('read'));
        fr.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('read'));
          img.onload = () => {
            const S = 256, c = document.createElement('canvas');
            c.width = c.height = S;
            const m = Math.min(img.width, img.height);
            c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
            resolve(c.toDataURL('image/jpeg', 0.85));
          };
          img.src = fr.result;
        };
        fr.readAsDataURL(file);
      });
    },

    /* تغییر رمز: true یا پیام خطا */
    async changePassword(u, oldPass, newPass) {
      const list = readUsers();
      const rows = mine(list, u);
      if (!rows.length) return 'حساب پیدا نشد. دوباره وارد شو.';
      if (rows[0].pass !== await hash(oldPass)) return 'رمز عبور فعلی درست نیست.';
      const h = await hash(newPass);
      rows.forEach((x) => { x.pass = h; });
      localStorage.setItem(USERS, JSON.stringify(list));
      return true;
    },

    deleteAccount(u) {
      const list = readUsers();
      const gone = mine(list, u);
      localStorage.setItem(USERS, JSON.stringify(list.filter((x) => !gone.includes(x))));
      const all = readProfiles();
      delete all[u._key];
      localStorage.setItem(PROFILES, JSON.stringify(all));
      this.logout();
    },

    logout() {
      sessionStorage.removeItem(SESSION);
      localStorage.removeItem(SESSION);
      location.href = 'index.html';
    }
  };
})();


/* ===== هدر: دکمه‌ی ورود ⇄ منوی کاربر ===== */
document.addEventListener('DOMContentLoaded', () => {
  const box = document.querySelector('.header-left') || document.querySelector('.header-actions');
  if (!box) return;

  const u = JF.get();
  if (!u) return;

  const isEmp = u.role === 'employer';
  const label = JF.label(u);
  const base = JF.profilePage(u.role);
  const items = isEmp
    ? [['ads', 'آگهی‌های من'], ['performance', 'مشاهده عملکرد'], ['wallet', 'کیف پول'], ['company', 'اطلاعات شرکت'], ['settings', 'تنظیمات']]
    : [['resume', 'رزومه من'], ['info', 'اطلاعات پایه'], ['sent', 'رزومه‌های ارسالی'], ['fav', 'علاقه‌مندی‌ها'], ['follow', 'دنبال‌شده‌ها'], ['wallet', 'کیف پول'], ['settings', 'تنظیمات']];

  /* آیکون‌ها دقیقاً همان SVGهای هدر index.html هستند */
  const bell = '<button class="icon-btn" type="button" aria-label="اعلان‌ها">' + `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="34" height="44"><svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"> <path d="M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3h-16a4 4 0 0 0 2 -3v-3a7 7 0 0 1 4 -6"></path> <path d="M9 17v1a3 3 0 0 0 6 0v-1"></path> </svg></svg>` + '</button>';
  const heart = '<a class="icon-btn" href="profile-seeker.html#fav" aria-label="علاقه‌مندی‌ها">' + `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="30" height="44">
                <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 512 512">
                    <g>
                        <polygon fill="#AC92EB" points="484.344,96.391 412.344,39.062 342.547,33.641 254.672,75.578 237.352,63.594 173.445,33.641 113.531,37.016 34.977,82.953 11.672,156.172 18.336,226.734 92.891,336.578 163.469,413.781 260.664,478.359 312.594,435.75 438.406,324.562 500.328,180.766"></polygon>
                        <g>
                            <path d="M362.656,21.344c-41.781,0-79.562,17.156-106.656,44.828C228.898,38.5,191.125,21.344,149.336,21.344 C66.859,21.344,0,88.188,0,170.656c0,170.688,256,320,256,320s256-149.312,256-320C512,88.188,445.141,21.344,362.656,21.344z M370.156,378.438c-46.469,42.688-93.562,74.156-114.156,87.188c-20.594-13.047-67.68-44.5-114.148-87.188 c-35.617-32.734-63.891-65.531-84.016-97.484c-24.219-38.453-36.5-75.547-36.5-110.297c0-34.188,13.312-66.312,37.484-90.5 c24.18-24.172,56.32-37.5,90.516-37.5c17.516,0,34.477,3.484,50.422,10.328c15.406,6.609,29.203,16.078,41,28.109L256,96.656 l15.242-15.562c11.789-12.031,25.602-21.5,41.008-28.109c15.938-6.844,32.906-10.328,50.406-10.328 c34.203,0,66.344,13.328,90.516,37.5c24.172,24.188,37.484,56.312,37.484,90.5c0,34.75-12.281,71.844-36.5,110.297 C434.031,312.906,405.766,345.703,370.156,378.438z"></path>
                        </g>
                    </g>
                </svg>
            </svg>` + '</a>';

  const avatar = u.photo
    ? '<img src="' + JF.esc(u.photo) + '" alt="">'
    : JF.esc(label.trim().charAt(0));

  box.innerHTML =
    (isEmp ? '<a class="hd-employer" href="profile-employer.html#ads">کارفرمایان</a>' + bell : heart + bell) +
    '<div class="user-menu">' +
      '<button class="user-btn" type="button" aria-haspopup="true" aria-expanded="false">' +
        '<span class="user-avatar">' + avatar + '</span>' +
        '<span class="user-name">' + JF.esc(label) + '</span>' +
      '</button>' +
      '<div class="user-drop" hidden>' +
        '<a class="ud-head" href="' + base + '">' + JF.esc(label) + '<small>' + (isEmp ? 'کارفرما' : 'کارجو') + ' · مشاهده پروفایل</small></a>' +
        items.map((i) => '<a href="' + base + '#' + i[0] + '">' + i[1] + '</a>').join('') +
        '<button type="button" class="ud-out">خروج از حساب</button>' +
      '</div>' +
    '</div>';

  const btn = box.querySelector('.user-btn'), drop = box.querySelector('.user-drop');
  const closeMenu = () => { drop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    drop.hidden = !drop.hidden;
    btn.setAttribute('aria-expanded', String(!drop.hidden));
  });
  drop.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', closeMenu);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  box.querySelector('.ud-out').addEventListener('click', JF.logout);
});


/* ===== صفحه‌های پروفایل (فقط جایی که <body data-role="seeker|employer"> باشد) ===== */
document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.role;
  if (!page) return;

  const u = JF.get();
  if (!u) { location.replace('login.html'); return; }
  if (u.role !== page) { location.replace(JF.profilePage(u.role)); return; }

  /* ---------- نام و عکس ---------- */
  const avatarHTML = () => u.photo
    ? '<img src="' + JF.esc(u.photo) + '" alt="">'
    : JF.esc(JF.label(u).trim().charAt(0));

  function renderIdentity() {
    document.querySelectorAll('[data-user-name]').forEach((el) => { el.textContent = JF.label(u); });
    document.querySelectorAll('#pfAvatar, #pfAvatarBig, .user-avatar').forEach((el) => { el.innerHTML = avatarHTML(); });
    const rm = document.getElementById('pfPhotoRemove');
    if (rm) rm.hidden = !u.photo;
  }
  renderIdentity();

  /* ---------- تب‌ها با hash ---------- */
  const tabs = [...document.querySelectorAll('.pf-nav a')];
  const panes = [...document.querySelectorAll('.pf-pane')];
  function show() {
    let id = location.hash.slice(1);
    if (!panes.some((p) => p.id === id)) id = panes[0].id;
    panes.forEach((p) => { p.hidden = p.id !== id; });
    tabs.forEach((t) => t.classList.toggle('is-on', t.getAttribute('href') === '#' + id));
  }
  window.addEventListener('hashchange', show);
  show();

  /* ---------- لیست‌های کشویی ---------- */
  const fill = (sel, list) => {
    sel.innerHTML = '<option value="">انتخاب کنید</option>' + list.map((x) => '<option>' + JF.esc(x) + '</option>').join('');
  };
  document.querySelectorAll('select[data-provinces]').forEach((s) => fill(s, JF.PROVINCES));
  document.querySelectorAll('select[data-activities]').forEach((s) => fill(s, JF.ACTIVITIES));

  /* ---------- عکس پروفایل ---------- */
  const photoInput = document.getElementById('pfPhotoInput');
  const photoMsg = document.getElementById('pfPhotoMsg');
  const defaultPhotoNote = photoMsg ? photoMsg.textContent : '';

  document.querySelectorAll('[data-photo-pick]').forEach((b) =>
    b.addEventListener('click', () => {
      // اگر کاربر از سایدبار روی دوربین زد، به بخش عکس ببریمش
      if (photoInput) photoInput.click();
    })
  );

  if (photoInput) {
    photoInput.addEventListener('change', async () => {
      const file = photoInput.files[0];
      photoInput.value = '';
      if (!file) return;
      try {
        u.photo = await JF.readPhoto(file);
        if (JF.save(u) === false) throw new Error('store');
        renderIdentity();
        if (photoMsg) { photoMsg.textContent = 'عکس پروفایل ذخیره شد.'; setTimeout(() => { photoMsg.textContent = defaultPhotoNote; }, 2500); }
      } catch (err) {
        const text = err.message === 'size' ? 'حجم عکس بیشتر از ۵ مگابایت است.'
          : err.message === 'type' ? 'لطفاً یک فایل عکس انتخاب کن.'
          : 'ذخیره‌ی عکس انجام نشد. عکس دیگری امتحان کن.';
        if (photoMsg) photoMsg.textContent = text;
      }
    });
  }

  const photoRemove = document.getElementById('pfPhotoRemove');
  if (photoRemove) {
    photoRemove.addEventListener('click', () => {
      delete u.photo;
      JF.save(u);
      renderIdentity();
    });
  }

  /* ---------- فرم‌های ذخیره‌شونده (فیلدها + تیک‌ها) ---------- */
  document.querySelectorAll('form[data-save]').forEach((f) => {
    [...f.elements].forEach((el) => {
      if (!el.name) return;
      if (el.type === 'checkbox') {
        if (u[el.name] !== undefined) el.checked = Boolean(u[el.name]);
      } else if (u[el.name]) {
        el.value = u[el.name];
      }
    });

    f.addEventListener('submit', (e) => {
      e.preventDefault();
      [...f.elements].forEach((el) => {
        if (!el.name || el.readOnly) return;
        if (el.type === 'checkbox') u[el.name] = el.checked;
        else u[el.name] = el.value.trim ? el.value.trim() : el.value;
      });
      JF.save(u);

      const m = f.querySelector('.pf-ok');
      if (m) { m.hidden = false; setTimeout(() => { m.hidden = true; }, 2000); }

      renderIdentity();
    });
  });

  /* ---------- تغییر رمز ---------- */
  const pwForm = document.getElementById('pwForm');
  if (pwForm) {
    const ok = pwForm.querySelector('.pf-ok');
    const err = pwForm.querySelector('.pf-err');
    const say = (text) => { err.textContent = text; err.hidden = !text; ok.hidden = true; };

    pwForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const cur = document.getElementById('curPass').value;
      const n1 = document.getElementById('newPass').value;
      const n2 = document.getElementById('newPass2').value;

      if (!cur) return say('رمز عبور فعلی را وارد کن.');
      if (n1.length < 8) return say('رمز جدید باید حداقل ۸ کاراکتر باشد.');
      if (n1 !== n2) return say('تکرار رمز جدید یکی نیست.');
      if (n1 === cur) return say('رمز جدید باید با رمز فعلی فرق داشته باشد.');

      const res = await JF.changePassword(u, cur, n1);
      if (res !== true) return say(res);

      say('');
      pwForm.reset();
      ok.hidden = false;
      setTimeout(() => { ok.hidden = true; }, 2500);
    });
  }

  /* ---------- حذف حساب ---------- */
  const del = document.getElementById('pfDelete');
  if (del) {
    del.addEventListener('click', () => {
      if (confirm('حساب شما برای همیشه حذف می‌شود. مطمئنی؟')) JF.deleteAccount(u);
    });
  }
});


/* =========================================================
   دروازه‌ی ورود + رزومه‌ساز + علاقه‌مندی‌ها
   - «ساخت رزومه» (index) → اگر وارد نشده: پیام ورود | اگر وارد شده: resume.html
   - «ارسال رزومه» (index و jobs) → همین رفتار
   - قلب (jobs) → اگر وارد نشده: پیام ورود | اگر وارد شده: ذخیره در علاقه‌مندی‌های پروفایل
   ========================================================= */
(function () {
  let dialog = null;

  function openGate(title, text, goLogin) {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'jf-gate';
      dialog.setAttribute('aria-labelledby', 'jfGateTitle');
      document.body.appendChild(dialog);
      dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    }

    dialog.innerHTML =
      '<div class="jf-gate-box">' +
        '<div class="jf-gate-icon" aria-hidden="true">🔒</div>' +
        '<h2 id="jfGateTitle"></h2>' +
        '<p></p>' +
        '<div class="jf-gate-actions">' +
          (goLogin ? '<a class="jf-gate-go" href="login.html">ادامه و ورود</a>' : '') +
          '<button type="button" class="jf-gate-skip">' + (goLogin ? 'فعلاً نه' : 'متوجه شدم') + '</button>' +
        '</div>' +
        (goLogin ? '<small>حساب ندارید؟ <a href="register.html?role=seeker">ثبت‌نام کنید</a></small>' : '') +
      '</div>';

    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('p').textContent = text;
    dialog.querySelector('.jf-gate-skip').addEventListener('click', () => dialog.close());
    dialog.showModal();
  }

  /* بررسی می‌کند کاربر کارجوی واردشده است؛ اگر نبود پیام می‌دهد و null برمی‌گرداند */
  function requireSeeker(loginText, employerText) {
    const user = JF.get();
    if (!user) {
      openGate('اول وارد حساب خود شوید', loginText, true);
      return null;
    }
    if (user.role === 'employer') {
      openGate('این بخش مخصوص کارجویان است', employerText, false);
      return null;
    }
    return user;
  }

  const cardInfo = (card) => ({
    id: ((card.querySelector('h3')?.textContent || '') + '|' +
         (card.querySelector('.jb-role p, .company-name')?.textContent || '')).trim(),
    title: card.querySelector('h3')?.textContent.trim() || '',
    company: card.querySelector('.jb-role p, .company-name')?.textContent.trim() || '',
    city: (card.querySelector('.pin')?.textContent || '').replace('📍', '').trim(),
    salary: (card.querySelector('.jb-salary')?.textContent || card.querySelector('.job-salary')?.textContent || '').trim(),
    logo: card.querySelector('.jb-logo img, .company-logo img')?.getAttribute('src') || ''
  });

  /* فاز capture: قبل از onclick داخل HTML اجرا می‌شود و جلویش را می‌گیرد */
  document.addEventListener('click', (e) => {

    /* ۱) دکمه‌ی «ساخت رزومه» در index.html */
    const build = e.target.closest('.resume-box button');
    if (build) {
      e.stopPropagation();
      e.preventDefault();
      if (requireSeeker(
        'برای ساخت رزومه، لطفاً ابتدا وارد حساب کاربری خود شوید.',
        'شما با حساب کارفرما وارد شده‌اید. برای ساخت رزومه با حساب کارجو وارد شوید.'
      )) {
        window.location.href = 'resume.html';
      }
      return;
    }

    /* ۲) «ارسال رزومه» در index.html (مشاغل ویژه) و jobs.html */
    const apply = e.target.closest('.jobs-section .job-action button, .jb-apply');
    if (apply && !apply.closest('.career-page')) {
      e.stopPropagation();
      const card = apply.closest('.job-card, .jb-card');
      const job = card ? card.querySelector('h3').textContent.trim() : '';
      if (requireSeeker(
        'برای ارسال رزومه جهت موقعیت «' + job + '»، لطفاً ابتدا وارد حساب کاربری خود شوید.',
        'شما با حساب کارفرما وارد شده‌اید. برای ارسال رزومه با حساب کارجو وارد شوید.'
      )) {
        window.location.href = 'resume.html';
      }
      return;
    }

    /* ۳) قلب علاقه‌مندی در jobs.html */
    const like = e.target.closest('.jb-like');
    if (like) {
      e.stopPropagation();
      const user = requireSeeker(
        'برای ذخیره‌ی آگهی در علاقه‌مندی‌ها، لطفاً ابتدا وارد حساب کاربری خود شوید.',
        'ذخیره‌ی آگهی فقط برای حساب کارجو فعال است.'
      );
      if (!user) return;

      const info = cardInfo(like.closest('.jb-card'));
      let favs = Array.isArray(user.favorites) ? user.favorites : [];
      const exists = favs.some((f) => f.id === info.id);

      favs = exists ? favs.filter((f) => f.id !== info.id) : favs.concat(info);
      user.favorites = favs;
      JF.save(user);
      like.classList.toggle('is-liked', !exists);
      console.log("قلب کلیک شد:", info, typeof window.JFNotify);
      if (!exists && typeof window.JFNotify === "function") {
    window.JFNotify(
        "به علاقه‌مندی‌ها اضافه شد ❤️",
        info.title + " از شرکت " + info.company + " به علاقه‌مندی‌های شما اضافه شد."
    );
}

if (exists && typeof window.JFNotify === "function") {
    window.JFNotify(
        "از علاقه‌مندی‌ها حذف شد",
        info.title + " از علاقه‌مندی‌های شما حذف شد."
    );
}
    }
  }, true);

  /* قلب‌های آگهی‌هایی که قبلاً ذخیره شده‌اند پر شوند */
  document.addEventListener('DOMContentLoaded', () => {
    const likes = document.querySelectorAll('.jb-like');
    if (!likes.length) return;
    const user = JF.get();
    if (!user || user.role !== 'seeker' || !Array.isArray(user.favorites)) return;

    likes.forEach((btn) => {
      const id = cardInfo(btn.closest('.jb-card')).id;
      btn.classList.toggle('is-liked', user.favorites.some((f) => f.id === id));
    });
  });

  /* نمایش علاقه‌مندی‌ها در صفحه‌ی پروفایل کارجو (نیاز به <div id="pfFavList"> در HTML) */
  /* نمایش علاقه‌مندی‌ها در صفحه‌ی پروفایل کارجو */
  document.addEventListener('DOMContentLoaded', () => {
    let box = document.getElementById('pfFavList');

    // اگر در HTML جایی برای لیست نبود، خودش داخل بخش علاقه‌مندی‌ها می‌سازد
    if (!box) {
      const pane = document.getElementById('fav');
      if (!pane) return;

      [...pane.children].forEach((el) => { if (el.tagName !== 'H2') el.remove(); });

      box = document.createElement('div');
      box.id = 'pfFavList';
      box.className = 'pf-list';
      pane.appendChild(box);
    }

    function render() {
      const user = JF.get();
      const favs = user && Array.isArray(user.favorites) ? user.favorites : [];

      if (!favs.length) {
        box.innerHTML = '<p class="pf-note">هنوز آگهی‌ای ذخیره نکرده‌اید. در صفحه‌ی مشاغل روی قلب هر آگهی بزنید.</p>';
        return;
      }

      box.innerHTML = favs.map((f, i) =>
        '<div class="pf-item"><div><b>' + JF.esc(f.title) + '</b>' +
        '<small>' + JF.esc(f.company) + (f.city ? ' • ' + JF.esc(f.city) : '') +
        (f.salary ? ' • ' + JF.esc(f.salary) : '') + '</small></div>' +
        '<button type="button" class="pf-btn ghost" data-rm="' + i + '">حذف</button></div>'
      ).join('');
    }

    box.addEventListener('click', (e) => {
      const rm = e.target.closest('[data-rm]');
      if (!rm) return;

      const user = JF.get();
      if (!user || !Array.isArray(user.favorites)) return;

      user.favorites.splice(Number(rm.dataset.rm), 1);
      JF.save(user);
      render();
    });

    render();
  });
})();

/* =========================================
   JOBFINDER - سیستم اعلان‌های داخل سایت
========================================= */

document.addEventListener("DOMContentLoaded", function () {

    const bell = document.querySelector(
        '.icon-btn[aria-label="اعلان‌ها"]'
    );

    if (!bell) return;

    const user = typeof JF !== "undefined" ? JF.get() : null;
    if (!user) return;

    const storageKey = "jf_notifications_" + (user._key || "user");
    const consentKey = "jf_notification_consent_" + (user._key || "user");

    let notifications = [];

    try {
        notifications = JSON.parse(localStorage.getItem(storageKey) || "[]");
        if (!Array.isArray(notifications)) notifications = [];
    } catch (error) {
        notifications = [];
    }

    /* ساخت پنل اعلان‌ها */
    const panel = document.createElement("div");
    panel.className = "jf-notification-panel";
    panel.hidden = true;

    panel.innerHTML = `
        <div class="jf-notification-head">
            <strong>اعلان‌های من</strong>
            <button type="button" class="jf-notification-close">×</button>
        </div>

        <div class="jf-notification-list"></div>
    `;

    document.body.appendChild(panel);

    const list = panel.querySelector(".jf-notification-list");

    /* ذخیره اعلان‌ها */
    function saveNotifications() {
        localStorage.setItem(storageKey, JSON.stringify(notifications));
    }

    /* تعداد اعلان‌های خوانده‌نشده */
    function updateBadge() {
        let badge = bell.querySelector(".jf-notification-badge");

        const unread = notifications.filter(item => !item.read).length;

        if (unread > 0) {
            if (!badge) {
                badge = document.createElement("span");
                badge.className = "jf-notification-badge";
                bell.appendChild(badge);
            }

            badge.textContent = unread > 99 ? "99+" : unread;
        } else if (badge) {
            badge.remove();
        }
    }

    /* نمایش اعلان‌ها در پنل */
    function renderNotifications() {

        if (!notifications.length) {
            list.innerHTML = `
                <div class="jf-notification-empty">
                    <span>🔔</span>
                    <p>هنوز اعلانی ندارید.</p>
                </div>
            `;
            updateBadge();
            return;
        }

        list.innerHTML = notifications.map(item => `
            <div class="jf-notification-item ${item.read ? "is-read" : ""}"
                 data-id="${item.id}">

                <div class="jf-notification-icon">🔔</div>

                <div class="jf-notification-content">
                    <strong>${escapeText(item.title)}</strong>
                    <p>${escapeText(item.message)}</p>
                    <small>${escapeText(item.date)}</small>
                </div>

                <button type="button"
                        class="jf-notification-delete"
                        data-delete="${item.id}"
                        aria-label="حذف اعلان">×</button>
            </div>
        `).join("");

        updateBadge();
    }

    /* جلوگیری از وارد شدن HTML داخل اعلان */
    function escapeText(value) {
        return String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    /* افزودن اعلان جدید */
    window.JFNotify = function (title, message) {

        const notification = {
            id: Date.now().toString() + Math.random().toString(16).slice(2),
            title: title,
            message: message,
            date: new Date().toLocaleString("fa-IR"),
            read: false
        };

        notifications.unshift(notification);

        saveNotifications();
        renderNotifications();

        /* پیام کوچک روی صفحه */
        const toast = document.createElement("div");
        toast.className = "jf-notification-toast";

        toast.innerHTML = `
            <strong>${escapeText(title)}</strong>
            <p>${escapeText(message)}</p>
        `;

        document.body.appendChild(toast);

        setTimeout(() => {
            toast.classList.add("show");
        }, 10);

        setTimeout(() => {
            toast.classList.remove("show");
            setTimeout(() => toast.remove(), 300);
        }, 3500);
    };

    /* باز و بسته کردن پنل با زنگوله */
    bell.addEventListener("click", function (event) {
        event.stopPropagation();

        panel.hidden = !panel.hidden;

        if (!panel.hidden) {
            notifications.forEach(item => item.read = true);
            saveNotifications();
            renderNotifications();
        }
    });

    panel.addEventListener("click", function (event) {
        event.stopPropagation();
    });

    panel.querySelector(".jf-notification-close").addEventListener("click", function () {
        panel.hidden = true;
    });

    /* حذف تکی اعلان */
    list.addEventListener("click", function (event) {

        const deleteButton = event.target.closest("[data-delete]");

        if (!deleteButton) return;

        const id = deleteButton.dataset.delete;

        notifications = notifications.filter(item => item.id !== id);

        saveNotifications();
        renderNotifications();
    });

    /* بستن پنل با کلیک بیرون */
    document.addEventListener("click", function (event) {
        if (!panel.contains(event.target) && !bell.contains(event.target)) {
            panel.hidden = true;
        }
    });

    /* بستن با Escape */
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") panel.hidden = true;
    });

    /* پنجره اجازه دریافت اعلان در اولین ورود */
    if (!localStorage.getItem(consentKey)) {

        const dialog = document.createElement("dialog");
        dialog.className = "jf-notification-consent";

        dialog.innerHTML = `
            <div class="jf-consent-content">
                <div class="jf-consent-icon">🔔</div>

                <h2>اعلان‌های JobFinder</h2>

                <p>
                    آیا می‌خواهید اعلان‌های مربوط به فرصت‌های شغلی
                    و شرکت‌های موردعلاقه‌تان را دریافت کنید؟
                </p>

                <div class="jf-consent-actions">
                    <button class="jf-consent-yes" type="button">
                        بله، حتماً
                    </button>

                    <button class="jf-consent-no" type="button">
                        فعلاً نه
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(dialog);

        dialog.querySelector(".jf-consent-yes").addEventListener("click", function () {
            localStorage.setItem(consentKey, "yes");
            dialog.close();
            dialog.remove();

            window.JFNotify(
                "اعلان‌ها فعال شدند",
                "از این به بعد اعلان‌های JobFinder را داخل سایت مشاهده می‌کنید."
            );
        });

        dialog.querySelector(".jf-consent-no").addEventListener("click", function () {
            localStorage.setItem(consentKey, "no");
            dialog.close();
            dialog.remove();
        });

        dialog.showModal();
    }

    renderNotifications();
});



/* =========================================
   JOBFINDER - علاقه‌مندی شرکت‌ها
========================================= */

document.addEventListener("DOMContentLoaded", function () {

    const user = JF.get();

    if (!user || user.role !== "seeker") return;

    const storageKey = "jf_company_favorites_" + user._key;

    function getFavorites() {
        try {
            const data = JSON.parse(localStorage.getItem(storageKey) || "[]");
            return Array.isArray(data) ? data : [];
        } catch {
            return [];
        }
    }

    function saveFavorites(data) {
        localStorage.setItem(storageKey, JSON.stringify(data));
        updateHeartCount();
    }

    /* شمارنده قلب هدر */
    function updateHeartCount() {
        const heart = document.querySelector(
            '.header-left .icon-btn[aria-label="علاقه‌مندی‌ها"]'
        );

        if (!heart) return;

        let badge = heart.querySelector(".company-fav-count");
        const count = getFavorites().length;

        if (count > 0) {
            if (!badge) {
                badge = document.createElement("span");
                badge.className = "company-fav-count";
                heart.appendChild(badge);
            }

            badge.textContent = count;
        } else if (badge) {
            badge.remove();
        }
    }

    /* افزودن دکمه قلب به صفحه شرکت */
    const companyProfile = document.querySelector(".company-profile");

    if (companyProfile) {
        const title = companyProfile.querySelector(".company-title h2");
        const logo = companyProfile.querySelector(".company-logo img");

        if (title) {
            const name = title.textContent.trim();
            const image = logo ? logo.getAttribute("src") : "";
            const page = location.pathname.split("/").pop();

            const button = document.createElement("button");
            button.type = "button";
            button.className = "jf-company-favorite";
            button.setAttribute("aria-label", "افزودن شرکت به علاقه‌مندی‌ها");

            function syncButton() {
                const active = getFavorites().some(item => item.page === page);

                button.classList.toggle("active", active);
                button.textContent = active ? "♥" : "♡";
            }

            button.addEventListener("click", function () {
                let favorites = getFavorites();
                const exists = favorites.some(item => item.page === page);

                if (exists) {
                    favorites = favorites.filter(item => item.page !== page);
                } else {
                    favorites.push({
                        name: name,
                        logo: image,
                        page: page
                    });
                }

                saveFavorites(favorites);
                syncButton();

                if (typeof window.JFNotify === "function") {
                    window.JFNotify(
                        exists ? "حذف از علاقه‌مندی‌ها" : "شرکت ذخیره شد",
                        exists
                            ? name + " از شرکت‌های موردعلاقه حذف شد."
                            : name + " به شرکت‌های موردعلاقه اضافه شد."
                    );
                }
            });

            const mainButton = companyProfile.querySelector(".company-main-btn");

            if (mainButton) {
                mainButton.insertAdjacentElement("beforebegin", button);
            } else {
                companyProfile.appendChild(button);
            }

            syncButton();
        }
    }

    /* نمایش شرکت‌ها در صفحه علاقه‌مندی‌ها */
    function renderCompanyFavorites() {
        const container = document.getElementById("companyFavoritesList");

        if (!container) return;

        const favorites = getFavorites();

        if (!favorites.length) {
            container.innerHTML = `
                <div class="pf-company-empty">
                    <div>♡</div>
                    <h3>هنوز شرکتی ذخیره نکرده‌اید</h3>
                    <p>در صفحه شرکت‌ها روی قلب بزنید تا شرکت موردعلاقه‌تان اینجا نمایش داده شود.</p>
                    <a href="companies.html">مشاهده شرکت‌ها</a>
                </div>
            `;
            return;
        }

        container.innerHTML = favorites.map((company, index) => `
            <article class="pf-company-card">
                <div class="pf-company-logo">
                    ${
                        company.logo
                            ? `<img src="${JF.esc(company.logo)}" alt="${JF.esc(company.name)}">`
                            : `<span>${JF.esc(company.name.charAt(0))}</span>`
                    }
                </div>

                <div class="pf-company-info">
                    <h3>${JF.esc(company.name)}</h3>
                    <small>شرکت موردعلاقه شما</small>
                </div>

                <a class="pf-company-view"
                   href="${JF.esc(company.page)}">
                    مشاهده شرکت
                </a>

                <button type="button"
                        class="pf-company-remove"
                        data-remove-company="${index}">
                    حذف
                </button>
            </article>
        `).join("");
    }

    /* حذف شرکت از صفحه علاقه‌مندی‌ها */
    document.addEventListener("click", function (event) {
        const button = event.target.closest("[data-remove-company]");

        if (!button) return;

        const index = Number(button.dataset.removeCompany);
        const favorites = getFavorites();

        favorites.splice(index, 1);

        saveFavorites(favorites);
        renderCompanyFavorites();
    });

    renderCompanyFavorites();
    updateHeartCount();

});

/* ===== منوی همبرگری مشترک همه‌ی صفحات =====
   این فایل را با <script src="menu.js" defer></script> در هر صفحه‌ای که
   <header class="header"> دارد بگذار. دکمه و پوشش تیره را خودش می‌سازد.
   در index.html منو داخل خود صفحه است و این فایل کاری نمی‌کند. */
(function () {
    var header = document.querySelector('.header');
    var nav = header && header.querySelector('.navbar');
    if (!header || !nav || document.getElementById('menuToggle')) return;

    header.classList.add('has-burger');
    nav.id = nav.id || 'mainNav';
    nav.setAttribute('aria-label', 'منوی اصلی');

    var btn = document.createElement('button');
    btn.className = 'menu-toggle';
    btn.id = 'menuToggle';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'باز کردن منو');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', nav.id);
    btn.innerHTML = '<span></span><span></span><span></span>';
    header.insertBefore(btn, header.firstChild);

    var overlay = document.createElement('div');
    overlay.className = 'nav-overlay';
    overlay.id = 'navOverlay';
    header.parentNode.insertBefore(overlay, header.nextSibling);

    function setOpen(open) {
        header.classList.toggle('menu-open', open);
        document.body.classList.toggle('nav-open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        btn.setAttribute('aria-label', open ? 'بستن منو' : 'باز کردن منو');
    }

    btn.addEventListener('click', function (e) {
        e.stopPropagation();
        setOpen(!header.classList.contains('menu-open'));
    });
    overlay.addEventListener('click', function () { setOpen(false); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
    window.matchMedia('(min-width: 901px)').addEventListener('change', function (m) { if (m.matches) setOpen(false); });
})();

/* =========================================================
   پروفایل (کارجو / کارفرما): منوی کشویی سفارشی، هم‌اندازه‌ی صفحه
   جایگزین لیست پیش‌فرض مرورگر که روی موبایل خیلی بزرگ باز می‌شد
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  if (!document.body.dataset.role) return;

  document.querySelectorAll('.pf-pane select').forEach((select) => {
    const wrap = document.createElement('div');
    wrap.className = 'pf-select';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pf-select-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');

    const list = document.createElement('ul');
    list.className = 'pf-select-list';
    list.setAttribute('role', 'listbox');
    list.hidden = true;

    let active = -1;
    const items = () => [...list.children];

    const sync = () => {
      const opt = select.options[select.selectedIndex];
      btn.textContent = opt ? opt.textContent : '';
      btn.classList.toggle('is-placeholder', !select.value);
    };

    const setActive = (n) => {
      const li = items();
      if (!li.length) return;
      active = (n + li.length) % li.length;
      li.forEach((el, i) => el.classList.toggle('is-active', i === active));
      li[active].scrollIntoView({ block: 'nearest' });
    };

    const build = () => {
      list.innerHTML = '';
      [...select.options].forEach((opt, i) => {
        if (!opt.value) return;                 // گزینه‌ی «انتخاب کنید» در لیست نمی‌آید
        const li = document.createElement('li');
        li.className = 'pf-select-item';
        li.setAttribute('role', 'option');
        li.dataset.i = i;
        li.textContent = opt.textContent;
        li.classList.toggle('is-selected', i === select.selectedIndex);
        li.addEventListener('mousedown', (e) => e.preventDefault());
        li.addEventListener('click', () => choose(i));
        list.appendChild(li);
      });
    };

    const isOpen = () => !list.hidden;

    const open = () => {
      build();
      const r = btn.getBoundingClientRect();
      const below = window.innerHeight - r.bottom;
      wrap.classList.toggle('up', below < 260 && r.top > below);
      wrap.classList.add('is-open');
      list.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      const sel = items().findIndex((li) => li.classList.contains('is-selected'));
      setActive(sel > -1 ? sel : 0);
    };

    const close = () => {
      wrap.classList.remove('is-open');
      list.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    };

    function choose(i) {
      select.selectedIndex = i;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
      close();
      btn.focus();
    }

    btn.addEventListener('click', () => (isOpen() ? close() : open()));

    btn.addEventListener('keydown', (e) => {
      if (!isOpen()) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(); }
        return;
      }
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const li = items()[active];
        if (li) choose(Number(li.dataset.i));
      } else if (e.key === 'Escape') { close(); }
    });

    document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) close(); });
    select.addEventListener('cs-sync', sync);

    select.classList.add('pf-select-native');
    select.insertAdjacentElement('afterend', wrap);
    wrap.append(btn, list);
    sync();
  });
});


/* =========================================================
   صفحه مشاغل: سایدبار فیلتر در موبایل (کشوی کناری)
   دکمه‌ها و پوشش تیره خودشان ساخته می‌شوند؛ به HTML دست نزن
   ========================================================= */
(function () {
  const form = document.getElementById('jbFilters');
  const aside = form && form.closest('.jb-filters');
  if (!aside) return;

  const overlay = document.createElement('div');
  overlay.className = 'jb-overlay';
  document.body.appendChild(overlay);

  // دکمه‌ی «فیلترها» کنار عنوان و جستجو
  const top = document.querySelector('.jb-top');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'jb-filter-toggle';
  toggle.innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg>فیلترها';
  if (top) top.appendChild(toggle);

  // دکمه‌ی بستن بالای کشو
  const head = form.querySelector('.jb-fhead');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'jb-close';
  close.setAttribute('aria-label', 'بستن فیلترها');
  close.textContent = '×';
  if (head) head.appendChild(close);

  // دکمه‌ی «نمایش نتایج» پایین کشو
  const done = document.createElement('button');
  done.type = 'button';
  done.className = 'jb-done';
  done.textContent = 'نمایش نتایج';
  form.appendChild(done);

  function setOpen(open) {
    aside.classList.toggle('is-open', open);
    overlay.classList.toggle('is-on', open);
    document.body.classList.toggle('jb-lock', open);
  }

  toggle.addEventListener('click', () => setOpen(true));
  close.addEventListener('click', () => setOpen(false));
  done.addEventListener('click', () => setOpen(false));
  overlay.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  window.matchMedia('(min-width: 901px)').addEventListener('change', (m) => { if (m.matches) setOpen(false); });
})();

/* =========================================================
   شرکت‌ها: دکمه‌ی «مشاهده همه» زیر هر کادر + شمارنده‌ی درست
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  const cats = document.querySelectorAll('.companies-directory-page .company-category');
  if (!cats.length) return;

  const count = document.getElementById('companiesCount');
  const all = document.querySelectorAll('.companies-directory-page .company-list-item');
  const toFa = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);

  function updateCount() {
    const shown = [...all].filter((c) => !c.hidden).length;
    if (count) count.textContent = toFa(shown) + ' شرکت از ' + toFa(all.length) + ' شرکت';
  }

  cats.forEach((cat) => {
    const extras = cat.querySelectorAll('.extra-company');
    if (!extras.length) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-more';
    btn.textContent = 'مشاهده همه';
    cat.appendChild(btn);

    btn.addEventListener('click', () => {
      extras.forEach((e) => { e.hidden = false; });
      btn.hidden = true;
      updateCount();
    });
  });

  // دکمه‌ی کلی دسکتاپ: همه را باز می‌کند و دکمه‌های کادرها را هم مخفی می‌کند
  const global = document.getElementById('showMoreCompanies');
  if (global) {
    global.addEventListener('click', () => {
      cats.forEach((c) => {
        const b = c.querySelector('.cat-more');
        if (b) b.hidden = true;
      });
      updateCount();
    });
  }

  updateCount();
});


/* =========================================================
   ثبت‌نام: جلوگیری از پنجره‌ی «پیشنهاد رمز قوی» گوگل
   و آوردن فیلد به وسط صفحه هنگام تایپ (برای موبایل)
   ========================================================= */
(function () {
  const form = document.getElementById('registerWizard');
  if (!form) return;

  form.setAttribute('autocomplete', 'off');

  form.querySelectorAll('input[type="password"]').forEach((inp) => {
    inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('data-lpignore', 'true');
    inp.setAttribute('data-1p-ignore', '');

    // فقط‌خواندنی تا لحظه‌ی لمس؛ مرورگر پیشنهاد رمز را نشان نمی‌دهد
    inp.readOnly = true;
    const unlock = () => { inp.readOnly = false; };
    inp.addEventListener('pointerdown', unlock);
    inp.addEventListener('focus', () => {
      unlock();
      setTimeout(() => inp.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250);
    });
  });

  // بقیه‌ی فیلدها هم هنگام تایپ در موبایل زیر کیبورد نمانند
  form.querySelectorAll('input[type="text"]').forEach((inp) => {
    inp.addEventListener('focus', () => {
      setTimeout(() => inp.scrollIntoView({ block: 'center', behavior: 'smooth' }), 250);
    });
  });
})();

/* اصلاحات صفحه‌های دسته‌بندی شغلی — بعد از script.js لود شود */
(function () {
    const $1 = (s, r = document) => r.querySelector(s);
    const notify = (t, m) => window.JFNotify?.(t, m);
    const favId = (j) => j.title + "|" + j.company;

    /* فقط کارجوی واردشده؛ وگرنه پیام ورود */
    function seeker() {
        const u = JF.get();
        if (u && u.role === "seeker") return u;
        const d = document.createElement("dialog");
        d.className = "jf-gate";
        d.innerHTML = '<div class="jf-gate-box"><h2>' + (u ? "مخصوص کارجویان" : "اول وارد حساب خود شوید") +
            '</h2><p>این کار با حساب کارجو انجام می‌شود.</p><div class="jf-gate-actions">' +
            (u ? "" : '<a class="jf-gate-go" href="login.html">ادامه و ورود</a>') +
            '<button type="button" class="jf-gate-skip">بستن</button></div></div>';
        document.body.appendChild(d);
        $1("button", d).onclick = () => d.close();
        d.onclose = () => d.remove();
        d.showModal();
        return null;
    }

    /* عدد روی قلب بالای صفحه: شغل‌ها + شرکت‌ها */
    function badge() {
        const u = JF.get();
        const heart = $1('.header-left .icon-btn[aria-label="علاقه‌مندی‌ها"]');
        if (!u || !heart) return;
        let companies = [];
        try {
            companies = JSON.parse(localStorage.getItem("jf_company_favorites_" + u._key)) || [];
        } catch {}
        const n = (u.favorites || []).length + companies.length;
        let b = $1(".company-fav-count", heart);
        if (!b && n) {
            b = document.createElement("span");
            b.className = "company-fav-count";
            heart.appendChild(b);
        }
        if (b) {
            b.textContent = n.toLocaleString("fa-IR");
            b.hidden = !n;
        }
    }
    document.addEventListener("DOMContentLoaded", badge);

    /* درخواست‌های ارسالی در پروفایل کارجو */
    document.addEventListener("DOMContentLoaded", () => {
        const pane = document.getElementById("sent");
        const list = JF.get()?.applications;
        if (!pane || !list?.length) return;
        [...pane.children].forEach((el) => {
            if (el.tagName !== "H2") el.remove();
        });
        pane.insertAdjacentHTML("beforeend", '<div class="pf-list">' + list.map((a) =>
            '<div class="pf-item"><div><b>' + JF.esc(a.title) + "</b><small>" + JF.esc(a.company) +
            " • مصاحبه: " + JF.esc(a.when) + "</small></div></div>").join("") + "</div>");
    });

    const list = document.getElementById("jobs-list");
    if (!list || !$1('[data-page="career"]')) return;

    /* اطلاعات هر کارت */
    const modal = $1(".career-modal");
    const body = document.getElementById("career-modal-body");
    const items = [...list.querySelectorAll(".career-job-card")].map((card, index) => {
        $1("[data-details]", card).click();
        const skills = body.querySelector("h3 ~ h3 + p")?.textContent || "";
        $1(".career-modal-close", modal).click();
        const info = [...card.querySelectorAll(".career-job-info span")].map((s) => s.textContent.slice(2).trim());
        const job = {
            title: $1("h3", card).textContent.trim(),
            company: $1(".career-company", card).textContent.trim(),
            city: info[0],
            salary: $1(".career-salary", card).textContent.replace("حقوق:", "").trim()
        };
        return {
            card,
            index,
            job,
            type: info[1],
            skills,
            pay: parseInt(fa2en(job.salary), 10) || 0
        };
    });

    /* ---------- قلب ---------- */
    function paint() {
        const favs = JF.get()?.favorites || [];
        items.forEach(({ card, job }) => {
            const on = favs.some((f) => f.id === favId(job));
            const h = $1(".career-favorite", card);
            h.classList.toggle("active", on);
            h.textContent = on ? "♥" : "♡";
        });
    }

    function toggle(job) {
        const u = seeker();
        if (!u) return;
        const favs = u.favorites || [];
        const had = favs.some((f) => f.id === favId(job));
        u.favorites = had
            ? favs.filter((f) => f.id !== favId(job))
            : favs.concat({ id: favId(job), logo: "", ...job });

        if (!JF.save(u)) return notify("ذخیره نشد", "حافظه‌ی مرورگر پر است.");
        paint();
        badge();
        notify(
            had ? "از علاقه‌مندی‌ها حذف شد" : "به علاقه‌مندی‌ها اضافه شد ❤️",
            job.title + " - " + job.company
        );
    }
    paint();

    /* ---------- جستجو و فیلتر ---------- */
    const search = document.getElementById("job-search");
    const type = document.getElementById("job-type");
    const sort = document.getElementById("salary-sort");
    const norm = (t) => t.toLowerCase()
        .replace(/ي/g, "ی")
        .replace(/ك/g, "ک")
        .replace(/[\s\u200c]/g, "");

    const none = document.createElement("div");
    none.className = "career-no-result";
    none.innerHTML = "<p>متأسفانه شغلی با این مشخصات پیدا نشد.</p>";

    function apply() {
        const word = norm(search.value);
        const typeName = type.value === "all" ? "" : type.options[type.selectedIndex].text.trim();
        const dir = { high: -1, low: 1 }[sort.value];
        let shown = 0;

        [...items].sort((a, b) => (dir ? dir * (a.pay - b.pay) : a.index - b.index)).forEach((x) => {
            const ok = norm([x.job.title, x.job.company, x.job.city, x.skills].join("|")).includes(word) &&
                (!typeName || x.type === typeName);
            x.card.hidden = !ok;
            if (ok) shown++;
            list.appendChild(x.card);
        });

        if (shown) none.remove();
        else list.appendChild(none);

        const count = document.getElementById("job-count");
        if (count) count.textContent = shown.toLocaleString("fa-IR") + " فرصت شغلی پیدا شد";
    } 

        /* ---------- فرم درخواست ---------- */

    const persianCalendar = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        year: "numeric",
        month: "numeric",
        day: "numeric"
    });

    const persianMonthName = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        month: "long",
        year: "numeric"
    });

    const persianDateLabel = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    const faNumber = (n) => Number(n).toLocaleString("fa-IR");

    const enNumber = (value) => Number(
        String(value).replace(/[۰-۹]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
    );

    const persianParts = (date) => Object.fromEntries(
        persianCalendar.formatToParts(date).map((part) => [part.type, part.value])
    );

    const dateOnly = (date) => {
        const d = new Date(date);
        d.setHours(12, 0, 0, 0);
        return d;
    };

    const samePersianMonth = (date, year, month) => {
        const p = persianParts(date);
        return enNumber(p.year) === year && enNumber(p.month) === month;
    };

    const findPersianMonthDays = (year, month) => {
        const days = [];
        const start = new Date(year + 621, 0, 1, 12);

        for (let i = 0; i < 400; i++) {
            const d = new Date(start);
            d.setDate(start.getDate() + i);

            if (samePersianMonth(d, year, month)) {
                days.push(d);
            } else if (days.length) {
                break;
            }
        }
        return days;
    };

    function applyForm() {
        const title = $1("h2", body).textContent.trim();
        const item = items.find((x) => x.job.title === title);
        const u = seeker();

        if (!u) return $1(".career-modal-close", modal).click();

        const job = item.job;

        if ((u.applications || []).some((a) => a.id === favId(job))) {
            body.innerHTML = "<h2>قبلاً ارسال شده</h2><p>برای این موقعیت یک بار درخواست ثبت کرده‌اید.</p>";
            return;
        }

        const hours = [9, 10, 11, 12, 13, 14, 15, 16, 17]
            .map((h) => faNumber(h) + ":۰۰");

        body.innerHTML = `
            <h2>درخواست همکاری</h2>
            <p>${job.title} - ${job.company}</p>

            <form id="career-apply-form">

                <label>نام و نام خانوادگی</label>
                <input name="fullName" value="${JF.esc(u.name)}" minlength="5" required>

                <label>شماره تماس</label>
                <input type="tel" name="phone"
                    value="${JF.esc(u.mobile)}"
                    inputmode="numeric"
                    dir="ltr"
                    maxlength="11"
                    pattern="09[0-9]{9}"
                    title="۱۱ رقم، شروع با ۰۹"
                    placeholder="09xxxxxxxxx"
                    required>

                <label>ایمیل</label>
                <input type="email" name="email"
                    value="${JF.esc(u.email)}" dir="ltr" required>

                <label>رزومه (PDF یا Word، حداکثر ۲۰ مگابایت)</label>
                <input type="file" name="resume"
                    accept=".pdf,.doc,.docx" required>

                <label>تاریخ و ساعت مصاحبه</label>

                <div class="jf-datetime-picker">
                    <input type="hidden" name="date">
                    <input type="hidden" name="time">

                    <button type="button" class="jf-datetime-toggle"
                        aria-expanded="false">
                        انتخاب تاریخ و ساعت
                    </button>

                    <div class="jf-datetime-panel" hidden>

                        <div class="jf-calendar-head">
                            <button type="button" class="jf-calendar-prev"
                                aria-label="ماه قبل">‹</button>

                            <strong class="jf-calendar-title"></strong>

                            <button type="button" class="jf-calendar-next"
                                aria-label="ماه بعد">›</button>
                        </div>

                        <div class="jf-calendar-weekdays">
                            <span>شنبه</span>
                            <span>یکشنبه</span>
                            <span>دوشنبه</span>
                            <span>سه‌شنبه</span>
                            <span>چهارشنبه</span>
                            <span>پنجشنبه</span>
                            <span>جمعه</span>
                        </div>

                        <div class="jf-calendar-days"></div>

                        <label class="jf-time-label">ساعت مصاحبه</label>

                        <select class="jf-calendar-time">
                            <option value="">انتخاب ساعت</option>
                            ${hours.map((h) => `<option value="${h}">${h}</option>`).join("")}
                        </select>

                        <p class="jf-calendar-hint">
                            ابتدا تاریخ و سپس ساعت را انتخاب کنید.
                        </p>
                    </div>
                </div>

                <label>توضیحات (اختیاری)</label>
                <textarea name="note" rows="3" maxlength="500"></textarea>

                <p class="apply-error" hidden></p>

                <button type="submit" class="career-apply-button">
                    ثبت درخواست
                </button>
            </form>
        `;

        const form = $1("form", body);
        const phone = form.elements.phone;

        phone.addEventListener("input", () => {
            phone.value = fa2en(phone.value).replace(/\D/g, "").slice(0, 11);
        });

        /* تقویم شمسی و انتخاب ساعت */
        const picker = $1(".jf-datetime-picker", form);
        const toggle = $1(".jf-datetime-toggle", picker);
        const panel = $1(".jf-datetime-panel", picker);
        const dateInput = form.elements.date;
        const timeInput = form.elements.time;
        const timeSelect = $1(".jf-calendar-time", picker);
        const titleEl = $1(".jf-calendar-title", picker);
        const daysEl = $1(".jf-calendar-days", picker);

        const minDate = new Date();
        minDate.setHours(0, 0, 0, 0);
        minDate.setDate(minDate.getDate() + 1);

        const maxDate = new Date(minDate);
        maxDate.setDate(maxDate.getDate() + 59);

        const firstViewParts = persianParts(dateOnly(minDate));
        let viewYear = enNumber(firstViewParts.year);
        let viewMonth = enNumber(firstViewParts.month);
        let selectedDate = null;

        const monthMove = (amount) => {
            viewMonth += amount;

            if (viewMonth < 1) {
                viewMonth = 12;
                viewYear--;
            }

            if (viewMonth > 12) {
                viewMonth = 1;
                viewYear++;
            }

            renderCalendar();
        };

        const updateToggle = () => {
            if (selectedDate && timeInput.value) {
                toggle.textContent = `${dateInput.value}، ساعت ${timeInput.value}`;
            } else if (selectedDate) {
                toggle.textContent = `${dateInput.value} - انتخاب ساعت`;
            } else {
                toggle.textContent = "انتخاب تاریخ و ساعت";
            }
        };

        const renderCalendar = () => {
            const monthDays = findPersianMonthDays(viewYear, viewMonth);
            const firstDay = monthDays[0];
            const offset = (firstDay.getDay() + 1) % 7;

            titleEl.textContent = persianMonthName.format(firstDay);
            daysEl.innerHTML = "";

            for (let i = 0; i < offset; i++) {
                const blank = document.createElement("span");
                blank.className = "jf-calendar-blank";
                daysEl.appendChild(blank);
            }

            monthDays.forEach((day) => {
                const date = dateOnly(day);
                const dayTime = date.getTime();
                const minTime = dateOnly(minDate).getTime();
                const maxTime = dateOnly(maxDate).getTime();
                const p = persianParts(date);
                const dayNumber = enNumber(p.day);

                const button = document.createElement("button");
                button.type = "button";
                button.className = "jf-calendar-day";
                button.textContent = faNumber(dayNumber);
                button.disabled = dayTime < minTime || dayTime > maxTime;

                if (selectedDate && date.toDateString() === selectedDate.toDateString()) {
                    button.classList.add("is-selected");
                }

                button.addEventListener("click", () => {
                    selectedDate = date;
                    dateInput.value = persianDateLabel.format(date);
                    updateToggle();
                    renderCalendar();
                });

                daysEl.appendChild(button);
            });

            const firstYear = enNumber(firstViewParts.year);
            const firstMonth = enNumber(firstViewParts.month);

            const prevMonth = viewYear < firstYear ||
                (viewYear === firstYear && viewMonth <= firstMonth);

            const lastParts = persianParts(maxDate);
            const lastYear = enNumber(lastParts.year);
            const lastMonth = enNumber(lastParts.month);

            const nextMonth = viewYear > lastYear ||
                (viewYear === lastYear && viewMonth >= lastMonth);

            $1(".jf-calendar-prev", picker).disabled = prevMonth;
            $1(".jf-calendar-next", picker).disabled = nextMonth;
        };

        $1(".jf-calendar-prev", picker).addEventListener("click", () => monthMove(-1));
        $1(".jf-calendar-next", picker).addEventListener("click", () => monthMove(1));

        timeSelect.addEventListener("change", () => {
            timeInput.value = timeSelect.value;
            updateToggle();
        });

        toggle.addEventListener("click", () => {
            panel.hidden = !panel.hidden;
            toggle.setAttribute("aria-expanded", String(!panel.hidden));
        });

        renderCalendar();

                /* ثبت و اعتبارسنجی فرم */
        form.addEventListener("submit", (e) => {
            e.preventDefault();

            const d = new FormData(form);
            const file = d.get("resume");

            const fail = (t) => {
                const p = $1(".apply-error", form);
                p.textContent = t;
                p.hidden = false;
            };

            if (!file || !/\.(pdf|docx?)$/i.test(file.name)) {
                return fail("فایل رزومه باید PDF یا Word باشد.");
            }

            if (file.size > 20 * 1024 * 1024) {
                return fail("حجم رزومه بیشتر از ۲۰ مگابایت است.");
            }

            if (!dateInput.value || !timeInput.value) {
                return fail("لطفاً تاریخ و ساعت مصاحبه را انتخاب کنید.");
            }

            const user = JF.get();
            if (!user) return fail("دوباره وارد حساب خود شوید.");

            const when = d.get("date") + "، ساعت " + d.get("time");

            user.applications = (user.applications || []).concat({
                id: favId(job),
                title: job.title,
                company: job.company,
                when,
                name: d.get("fullName"),
                phone: d.get("phone"),
                email: d.get("email"),
                resume: file.name,
                note: d.get("note")
            });

            if (!JF.save(user)) {
                return fail("ذخیره نشد؛ حافظه‌ی مرورگر پر است.");
            }

            notify("درخواست ثبت شد ✅", job.title + " - " + when);

            body.innerHTML = `
                <h2>درخواست شما ثبت شد ✅</h2>
                <p>${job.title}</p>
                <p>${when}</p>
            `;
        });
    }

    /* ---------- استایل فرم و تقویم ---------- */
    const style = document.createElement("style");

    style.textContent = `
        .career-modal-content select,
        .career-modal-content textarea,
        .jf-datetime-toggle {
            width: 100%;
            box-sizing: border-box;
            padding: 10px;
            border: 1px solid #e8e2f0;
            border-radius: 9px;
            font: inherit;
            background: #fff;
            color: inherit;
        }

        .career-modal-content textarea {
            resize: none;
        }

        .jf-datetime-picker {
            position: relative;
            width: 100%;
        }

        .jf-datetime-toggle {
            text-align: right;
            cursor: pointer;
        }

        .jf-datetime-panel {
            position: relative;
            margin-top: 8px;
            padding: 14px;
            border: 1px solid #e8e2f0;
            border-radius: 12px;
            background: #fff;
            box-shadow: 0 8px 24px rgba(40,20,80,.08);
        }

        .jf-calendar-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            margin-bottom: 12px;
        }

        .jf-calendar-head button {
            width: 34px;
            height: 34px;
            border: 0;
            border-radius: 8px;
            background: #f2edff;
            color: #5528d3;
            font-size: 22px;
            cursor: pointer;
        }

        .jf-calendar-head button:disabled {
            opacity: .35;
            cursor: not-allowed;
        }

        .jf-calendar-weekdays,
        .jf-calendar-days {
            display: grid;
            grid-template-columns: repeat(7, minmax(0, 1fr));
            gap: 5px;
            text-align: center;
        }

        .jf-calendar-weekdays {
            margin-bottom: 7px;
            font-size: 12px;
            color: #777;
        }

        .jf-calendar-day,
        .jf-calendar-blank {
            min-width: 0;
            min-height: 36px;
        }

        .jf-calendar-day {
            border: 0;
            border-radius: 8px;
            background: #f7f5fb;
            color: #292333;
            font: inherit;
            cursor: pointer;
        }

        .jf-calendar-day:disabled {
            opacity: .3;
            cursor: not-allowed;
        }

        .jf-calendar-day.is-selected {
            background: #5528d3;
            color: #fff;
        }

        .jf-time-label {
            display: block;
            margin-top: 14px;
            margin-bottom: 6px;
        }

        .jf-calendar-hint {
            margin: 8px 0 0;
            font-size: 12px;
            color: #777;
        }

        .apply-error {
            color: #c92a2a;
        }
    `;

    document.head.appendChild(style);

    /* فاز capture: جلوی کد قدیمی script.js گرفته می‌شود */
    document.addEventListener("click", (e) => {
        const heart = e.target.closest(".career-favorite");
        const send = e.target.closest("[data-apply]");
        const reset = e.target.closest("#reset-filters");

        if (!heart && !send && !reset && !e.target.closest("#search-btn")) return;

        e.stopPropagation();

        if (heart) {
            return toggle(items.find((x) => x.card.contains(heart)).job);
        }

        if (send) return applyForm();

        if (reset) {
            search.value = "";
            type.value = "all";
            sort.value = "default";

            [type, sort].forEach((s) => {
                s.dispatchEvent(new Event("cs-sync"));
            });
        }

        apply();
    }, true);

    ["input", "change"].forEach((name) => {
        document.addEventListener(name, (e) => {
            if (![search, type, sort].includes(e.target)) return;
            e.stopPropagation();
            apply();
        }, true);
    });

})();