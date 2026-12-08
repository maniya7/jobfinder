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
    ".job-search select, .jb-searchbar select, .jb-search-panel select"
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


/* ===== ۴) صفحه مشاغل: فیلتر، جستجو، شهر، نمای لیستی و ذخیره آگهی ===== */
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

    // دکمه‌ی قلب
    document.querySelectorAll(".jb-like").forEach((btn) =>
        btn.addEventListener("click", () => btn.classList.toggle("is-liked"))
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


/* ===== ثبت‌نام ===== */

/* =========================================================
   register.js — ثبت‌نام دو مرحله‌ای
   بعد از auth.js لود می‌شود و از تابع‌های همان فایل استفاده می‌کند
   (normalizeId, hashText, readUsers, saveUsers, saveSession,
    setError, showMessage, watchInputs, goHome, $)
   ========================================================= */
/* =========================================================
   register.js — ثبت‌نام دو مرحله‌ای (کاملاً مستقل از auth.js)
   فرمت ذخیره‌ی کاربر با login.html سازگار است (jf_users / jf_session)
   ========================================================= */
/* =========================================================
   register.js — ثبت‌نام دو مرحله‌ای (کاملاً مستقل از auth.js)
   فرمت ذخیره‌ی کاربر با login.html سازگار است (jf_users / jf_session)
   ========================================================= */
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
    const label2 = $("#step2Label");
    const role = () => $('input[name="role"]:checked').value;
    const currentPane = () => panes.find((p) => !p.hidden);

    /* ---------- مرحله‌ها ---------- */
    function syncRole() {
        const r = role();
        groups.forEach((g) => (g.hidden = g.dataset.roleGroup !== r));
        label2.textContent = r === "employer" ? "اطلاعات سازمان" : "اطلاعات تحصیلی";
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