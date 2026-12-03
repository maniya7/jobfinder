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

document.querySelectorAll(".job-search select, .jb-searchbar select").forEach(makeSelect);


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
    const citySelect = document.getElementById("jbCity");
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
                (!word || norm(card.textContent).includes(word));

            card.hidden = !ok;
            if (ok) shown++;
        });

        if (count) count.textContent = shown ? `${shown.toLocaleString("fa-IR")} شغل پیدا شد` : "شغلی پیدا نشد";
        if (empty) empty.hidden = shown !== 0;
    }

    form.addEventListener("input", apply);
    if (query) query.addEventListener("input", apply);
    if (citySelect) citySelect.addEventListener("change", apply);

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
