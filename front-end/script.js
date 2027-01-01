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


/* ===== ۴) صفحه مشاغل: فیلتر، جستجو، شهر، نمای لیستی (داده واقعی از بک‌اند) ===== */
(function () {
    const form = document.getElementById("jbFilters");
    if (!form) return;

    const query = document.getElementById("jbQuery");
    const minInput = document.getElementById("jbMin");
    const maxInput = document.getElementById("jbMax");
    const citySelect = document.getElementById("jobCity");
    const orderSelect = document.getElementById("jbOrder");
    const grid = document.querySelector(".jb-grid");

    // کارت‌های نمونه را کنار می‌گذاریم؛ فقط آگهی‌های واقعی از /api/jobs/list/ نمایش داده می‌شوند
    if (grid) grid.querySelectorAll(".jb-card").forEach((card) => card.remove());

    const checked = (name) =>
        [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);

    // بک‌اند برای هر فیلتر یک مقدار می‌پذیرد؛ اولین گزینه‌ی تیک‌خورده ارسال می‌شود
    const first = (name) => checked(name)[0] || "";

    function collect(page) {
        const params = new URLSearchParams();
        const word = (query?.value || "").trim();
        if (word) params.set("q", word);

        const city = citySelect ? citySelect.value : "all";
        if (city && city !== "all") params.set("city", city);

        [["category", "category"], ["schedule", "work_schedule"], ["employment", "employment"], ["style", "work_style"]]
            .forEach(([inputName, apiName]) => {
                const value = first(inputName);
                if (value) params.set(apiName, value);
            });

        // فیلدهای حقوق صفحه به میلیون تومان است؛ بک‌اند به تومان مقایسه می‌کند
        if (minInput?.value !== "" && minInput?.value != null) {
            const min = Number(minInput.value);
            if (Number.isFinite(min) && min >= 0) params.set("salary_min", String(min * 1000000));
        }
        if (maxInput?.value !== "" && maxInput?.value != null) {
            const max = Number(maxInput.value);
            if (Number.isFinite(max) && max >= 0) params.set("salary_max", String(max * 1000000));
        }

        if (orderSelect?.value) params.set("ordering", orderSelect.value);
        if (page && page > 1) params.set("page", String(page));
        return params;
    }

    let timer = null;
    function reload(delay) {
        clearTimeout(timer);
        if (delay) timer = setTimeout(() => window.JFJobs?.load(1), delay);
        else window.JFJobs?.load(1);
    }

    window.JFJobsFilters = { collect, reload };

    form.addEventListener("input", () => reload(300));
    form.addEventListener("change", () => reload(0));
    if (query) query.addEventListener("input", () => reload(300));
    if (citySelect) citySelect.addEventListener("change", () => reload(0));
    if (orderSelect) orderSelect.addEventListener("change", () => reload(0));

    // دکمه‌ی جستجو و کلید Enter
    document.getElementById("jbSearchBtn")?.addEventListener("click", () => reload(0));
    query?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); reload(0); } });

    // دکمه‌ی بازنشانی: فیلترها + کلمه + شهر + مرتب‌سازی
    form.addEventListener("reset", () => {
        if (query) query.value = "";
        if (citySelect) {
            citySelect.value = "all";
            citySelect.dispatchEvent(new Event("cs-sync"));
        }
        if (orderSelect) orderSelect.value = "newest";
        setTimeout(() => reload(0), 0);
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
})();

/* =========================================================
   JF API — ارتباط متمرکز با بک‌اند جنگو و احراز هویت JWT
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

const JF_API_BASE = "http://127.0.0.1:8000";
const JF_KEYS = {
    access: "jf_access_token",
    refresh: "jf_refresh_token",
    session: "jf_session",
    remember: "jf_remember",
};
const JF_LEGACY_USERS_KEY = "jf_users";
const JF_PROFILES_KEY = "jf_profiles";

const JF_MESSAGES = {
    network: "اتصال به سرور برقرار نشد. لطفاً مطمئن شوید سرور در حال اجراست و دوباره تلاش کنید.",
    session: "نشست شما منقضی شده است. لطفاً دوباره وارد شوید.",
    server: "خطا در سرور. لطفاً کمی بعد دوباره تلاش کنید.",
    validation: "لطفاً اطلاعات وارد شده را بررسی کنید.",
    generic: "درخواست با خطا مواجه شد. لطفاً دوباره تلاش کنید.",
    forbidden: "اجازه انجام این عملیات را ندارید.",
    notFound: "مورد درخواستی یافت نشد.",
    credentials: "اطلاعات ورود نادرست است.",
};

const JF_FIELD_LABELS = {
    identifier: "ایمیل یا شماره موبایل",
    email: "ایمیل",
    mobile: "شماره موبایل",
    pass: "رمز عبور",
    password: "رمز عبور",
    password_confirm: "تکرار رمز عبور",
    name: "نام و نام خانوادگی",
    terms: "پذیرش قوانین",
    role: "نوع حساب",
    education: "آخرین مقطع تحصیلی",
    major: "رشته تحصیلی",
    province: "استان",
    organization: "نام مؤسسه یا سازمان",
    brand: "نام برند",
    activity: "زمینه فعالیت",
    website: "آدرس وب‌سایت",
    title: "عنوان آگهی",
    description: "توضیحات آگهی",
    employment_type: "نوع استخدام",
    work_schedule: "برنامه کاری",
    work_style: "سبک کار",
    salary_min: "حداقل حقوق",
    salary_max: "حداکثر حقوق",
    location: "محل کار",
    experience_required: "سابقه مورد نیاز",
    deadline: "تاریخ انقضا",
    job: "آگهی",
    resume: "رزومه",
    cover_letter: "متن معرفی",
    status: "وضعیت",
};

const JF_PASSWORD_HINTS = [
    [/too short/i, "رمز عبور خیلی کوتاه است (حداقل ۸ کاراکتر)."],
    [/too common/i, "این رمز عبور خیلی رایج است؛ رمز پیچیده‌تری انتخاب کن."],
    [/entirely numeric/i, "رمز عبور نباید فقط شامل اعداد باشد."],
    [/too similar/i, "رمز عبور بیش از حد به اطلاعات حساب شما شبیه است."],
];

function jfApiError(message, kind, status, data) {
    const error = new Error(message);
    error.kind = kind;
    error.status = status;
    error.data = data;
    return error;
}

/* فقط توکن و نشست نگهداری می‌شود؛ هیچ رمز یا هش رمزی در مرورگر ذخیره نمی‌شود */
function jfClearAuth() {
    [localStorage, sessionStorage].forEach((store) => {
        [...Object.values(JF_KEYS), JF_LEGACY_USERS_KEY].forEach((key) => {
            try { store.removeItem(key); } catch (e) {}
        });
    });
}

function jfTokenStore() {
    const hasLocal =
        localStorage.getItem(JF_KEYS.access) ||
        localStorage.getItem(JF_KEYS.refresh) ||
        localStorage.getItem(JF_KEYS.remember) === "1";
    return hasLocal ? localStorage : sessionStorage;
}

function jfGetToken(kind) {
    const key = kind === "refresh" ? JF_KEYS.refresh : JF_KEYS.access;
    return jfTokenStore().getItem(key);
}

function jfSaveTokens(access, refresh, remember) {
    const store = remember ? localStorage : sessionStorage;
    [localStorage, sessionStorage].forEach((s) => {
        try {
            s.removeItem(JF_KEYS.access);
            s.removeItem(JF_KEYS.refresh);
            s.removeItem(JF_KEYS.remember);
        } catch (e) {}
    });
    store.setItem(JF_KEYS.access, access);
    if (refresh) store.setItem(JF_KEYS.refresh, refresh);
    store.setItem(JF_KEYS.remember, remember ? "1" : "0");
}

function jfReadSession() {
    try {
        const raw = jfTokenStore().getItem(JF_KEYS.session);
        return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
}

function jfSaveSession(session, remember) {
    (remember ? localStorage : sessionStorage).setItem(
        JF_KEYS.session,
        JSON.stringify(session)
    );
}

function jfIsRemembered() {
    return localStorage.getItem(JF_KEYS.remember) === "1" ||
        (!sessionStorage.getItem(JF_KEYS.remember) && jfTokenStore() === localStorage);
}

function jfRoleFromAccountType(accountType) {
    return accountType === "employer" ? "employer" : "seeker";
}

function jfSessionFromAuth(auth, me, extra) {
    const accountType = (me && me.account_type) || (auth && auth.account_type);
    const mobile = (me && me.phone_number) || (extra && extra.mobile) || (auth && auth.mobile) || "";
    const email = (me && me.email) || (auth && auth.email) || (extra && extra.email) || "";
    return {
        id: mobile || email || String((auth && auth.id) || ""),
        name: (me && me.full_name) || (auth && auth.full_name) || "",
        role: jfRoleFromAccountType(accountType),
        mobile,
        email,
    };
}

/* اطلاعات غیرحساس ثبت‌نام را برای پر کردن خودکار صفحه پروفایل نگه می‌دارد */
function jfRememberSignupProfile(role, profile, session) {
    const key = session.mobile || session.email || session.id;
    if (!key) return;
    let all = {};
    try { all = JSON.parse(localStorage.getItem(JF_PROFILES_KEY) || "{}") || {}; }
    catch (e) { all = {}; }

    const mapped = role === "employer"
        ? {
              city: profile.province,
              org: profile.organization,
              brand: profile.brand,
              activity: profile.activity,
              website: profile.website
          }
        : { degree: profile.education, major: profile.major, city: profile.province };

    all[key] = Object.assign({}, all[key], mapped);
    try { localStorage.setItem(JF_PROFILES_KEY, JSON.stringify(all)); } catch (e) {}
}

function jfActivateAuth(auth, remember, signup) {
    jfSaveTokens(auth.access, auth.refresh, remember);
    const session = jfSessionFromAuth(auth, null, signup);
    jfSaveSession(session, remember);
    if (signup && signup.role && signup.profile) {
        jfRememberSignupProfile(signup.role, signup.profile, session);
    }
    return session;
}

function jfPersianMessage(message, fallback) {
    if (!message) return fallback;
    if (/[\u0600-\u06FF]/.test(message)) return message;
    const hint = JF_PASSWORD_HINTS.find(([pattern]) => pattern.test(message));
    return hint ? hint[1] : fallback;
}

function jfFirstMessage(value) {
    if (typeof value === "string") return value;
    if (Array.isArray(value)) return value.find((x) => typeof x === "string" && x) || "";
    if (value && typeof value === "object") {
        for (const key of Object.keys(value)) {
            const found = jfFirstMessage(value[key]);
            if (found) return found;
        }
    }
    return "";
}

function jfMessageFromErrors(data, fallback) {
    if (!data || typeof data !== "object") return fallback;

    const detail = jfFirstMessage(data.detail);
    if (detail) return jfPersianMessage(detail, fallback);

    const nonField = jfFirstMessage(data.non_field_errors);
    if (nonField) return jfPersianMessage(nonField, fallback);

    const parts = [];
    const collect = (obj, parentKey) => {
        if (Array.isArray(obj)) {
            obj.forEach((item) => {
                if (typeof item === "string" && item) {
                    const label = JF_FIELD_LABELS[parentKey];
                    const msg = jfPersianMessage(item, fallback);
                    parts.push(label ? `${label}: ${msg}` : msg);
                }
            });
            return;
        }
        if (!obj || typeof obj !== "object") return;
        Object.keys(obj).forEach((key) => {
            if (key === "detail" || key === "non_field_errors") return;
            collect(obj[key], key);
        });
    };
    collect(data, "");

    return parts.length ? parts.slice(0, 3).join(" • ") : fallback;
}

function jfApplyFieldErrors(form, data, mapping) {
    if (!data || typeof data !== "object") return;
    Object.keys(mapping).forEach((key) => {
        if (!data[key]) return;
        const message = jfFirstMessage(data[key]);
        if (message) setError(mapping[key], jfPersianMessage(message, ""));
    });
}

async function jfParseResponse(response) {
    try { return await response.json(); }
    catch (e) { return {}; }
}

function jfAccessExpiringSoon(token) {
    try {
        const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        const payload = JSON.parse(atob(part));
        return !payload.exp || payload.exp * 1000 - Date.now() < 30000;
    } catch (e) { return false; }
}

let jfRefreshPromise = null;

async function jfRefreshTokens() {
    if (jfRefreshPromise) return jfRefreshPromise;

    const refresh = jfGetToken("refresh");
    if (!refresh) throw jfApiError(JF_MESSAGES.session, "auth", 401);

    jfRefreshPromise = (async () => {
        let response;
        try {
            response = await fetch(`${JF_API_BASE}/api/accounts/token/refresh/`, {
                method: "POST",
                headers: { "Content-Type": "application/json", "Accept": "application/json" },
                body: JSON.stringify({ refresh })
            });
            const data = await jfParseResponse(response);
            if (!response.ok || !data.access) {
                jfClearAuth();
                throw jfApiError(JF_MESSAGES.session, "auth", response.status, data);
            }
            jfSaveTokens(data.access, refresh, jfIsRemembered());
            return data.access;
        } catch (err) {
            if (err.kind === "network") throw jfApiError(JF_MESSAGES.network, "network", 0);
            if (err.kind === "auth") throw err;
            jfClearAuth();
            throw jfApiError(JF_MESSAGES.session, "auth", response ? response.status : 401);
        } finally {
            jfRefreshPromise = null;
        }
    })();

    return jfRefreshPromise;
}

async function jfApiRequest(path, options = {}) {
    const { method = "GET", body = null, auth = true, retry = true } = options;
    const headers = { "Accept": "application/json" };
    if (body !== null) headers["Content-Type"] = "application/json";
    if (auth) {
        const access = jfGetToken("access");
        if (access) headers["Authorization"] = `Bearer ${access}`;
    }

    let response;
    try {
        response = await fetch(JF_API_BASE + path, {
            method,
            headers,
            body: body !== null ? JSON.stringify(body) : undefined
        });
    } catch (err) {
        throw jfApiError(JF_MESSAGES.network, "network", 0);
    }

    const data = await jfParseResponse(response);

    if (response.status === 401 && auth && retry && jfGetToken("refresh")) {
        await jfRefreshTokens();
        return jfApiRequest(path, { method, body, auth, retry: false });
    }

    if (response.ok) return data;

    if (response.status === 401) {
        if (auth && jfGetToken("access")) jfClearAuth();
        throw jfApiError(
            jfPersianMessage(data.detail, auth ? JF_MESSAGES.session : JF_MESSAGES.credentials),
            auth ? "auth" : "credentials",
            401,
            data
        );
    }
    if (response.status === 400 || response.status === 422) {
        throw jfApiError(
            jfMessageFromErrors(data, JF_MESSAGES.validation),
            "validation",
            response.status,
            data
        );
    }
    if (response.status === 403) {
        throw jfApiError(jfPersianMessage(data.detail, JF_MESSAGES.forbidden), "forbidden", 403, data);
    }
    if (response.status === 404) throw jfApiError(JF_MESSAGES.notFound, "notFound", 404, data);
    if (response.status >= 500) throw jfApiError(JF_MESSAGES.server, "server", response.status, data);
    throw jfApiError(jfMessageFromErrors(data, JF_MESSAGES.generic), "error", response.status, data);
}

async function jfFetchMe() {
    const me = await jfApiRequest("/api/accounts/me/", { auth: true });
    const session = Object.assign({}, jfReadSession() || {}, {
        id: me.phone_number || me.email || String(me.id || ""),
        name: me.full_name || "",
        mobile: me.phone_number || "",
        email: me.email || "",
        role: jfRoleFromAccountType(me.account_type)
    });
    jfSaveSession(session, jfIsRemembered());
    return me;
}

async function jfSyncSession() {
    const access = jfGetToken("access");
    if (!access && !jfGetToken("refresh")) {
        if (localStorage.getItem(JF_KEYS.session) || sessionStorage.getItem(JF_KEYS.session)) {
            jfClearAuth();
        }
        return null;
    }
    try {
        if (!access || jfAccessExpiringSoon(access)) await jfRefreshTokens();
        return await jfFetchMe();
    } catch (err) {
        if (err.kind === "auth") {
            jfClearAuth();
            location.reload();
        }
        return null;
    }
}

document.addEventListener("DOMContentLoaded", () => { jfSyncSession(); });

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
   register.js — ثبت‌نام دو مرحله‌ای (متصل به POST /api/accounts/register/)
   ========================================================= */
(function () {
    const form = document.getElementById("registerWizard");
    if (!form || form.dataset.wired) return;      // جلوی اجرای دوباره
    form.dataset.wired = "1";

    const $ = (selector, root = form) => root.querySelector(selector);

    /* ---------- ابزارها ---------- */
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

        const button = $('button[type="submit"]');
        const restoreButton = () => {
            const unlocked = f.terms.checked && f.remember.checked;
            button.disabled = !unlocked;
            button.classList.toggle("is-locked", !unlocked);
        };
        if (button.disabled) return;
        button.disabled = true;

        const payload = {
            name: f.name.value.trim().replace(/\s+/g, " "),
            role: r,
            mobile,
            email,
            password: f.pass.value,
            password_confirm: f.confirm.value,
            terms: f.terms.checked,
            remember: f.remember.checked,
            profile:
                r === "seeker"
                    ? { education: f.edu.value, major: f.major.value.trim(), province: f.sProvince.value }
                    : {
                          province: f.eProvince.value,
                          organization: f.org.value.trim(),
                          brand: f.brand.value.trim(),
                          activity: f.activity.value,
                          website: f.website.value.trim()
                      }
        };

        try {
            const auth = await jfApiRequest("/api/accounts/register/", {
                method: "POST",
                body: payload,
                auth: false
            });
            jfActivateAuth(auth, f.remember.checked, payload);
            try { await jfFetchMe(); } catch (e) {}

            showMessage("حساب شما ساخته شد. در حال انتقال...", "ok");
            setTimeout(() => (window.location.href = "index.html"), 1100);
        } catch (err) {
            restoreButton();
            if (err.kind === "validation") {
                jfApplyFieldErrors(form, err.data, {
                    name: f.name,
                    mobile: f.mobile,
                    email: f.email,
                    pass: f.pass,
                    password: f.pass,
                    password_confirm: f.confirm,
                    terms: f.terms
                });
            }
            showMessage(err.message || "ثبت‌نام انجام نشد. لطفاً دوباره تلاش کنید.", "error");
        }
    });

    // register.html?role=employer  →  گزینه‌ی کارفرما از قبل انتخاب شود
    const wantedRole = new URLSearchParams(location.search).get("role");
    if (wantedRole === "employer" || wantedRole === "seeker") {
        const radio = form.querySelector('input[name="role"][value="' + wantedRole + '"]');
        if (radio) radio.checked = true;
    }

    syncRole();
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
        const restoreButton = () => {
            button.disabled = !remember.checked;
            button.classList.toggle("is-locked", !remember.checked);
        };
        if (button.disabled) return;
        button.disabled = true;

        try {
            const auth = await jfApiRequest("/api/accounts/login/", {
                method: "POST",
                body: {
                    identifier: id.value,
                    password: passInput.value,
                    remember_me: remember.checked
                },
                auth: false
            });
            jfActivateAuth(auth, remember.checked, null);
            try { await jfFetchMe(); } catch (err) {}

            showMessage(form, "خوش آمدی! در حال انتقال...", "ok");
            goHome();
        } catch (err) {
            restoreButton();
            if (err.kind === "validation") {
                jfApplyFieldErrors(form, err.data, {
                    identifier: idInput,
                    password: passInput
                });
            }
            showMessage(form, err.message || "ورود انجام نشد. لطفاً دوباره تلاش کنید.", "error");
        }
    });
})();


//////////////////////////////////////////////////////////////////
(() => {
    /* ???????? ????????? ????: ???????? ????? ?? /api/jobs/list/ ? ?????? ?? /api/jobs/detail/ */
    const page = document.querySelector('[data-page="career"]');
    if (!page) return;

    const category = page.dataset.category;
    const jobsList = document.getElementById('jobs-list');
    const searchInput = document.getElementById('job-search');
    const searchButton = document.getElementById('search-btn');
    const jobType = document.getElementById('job-type');
    const salarySort = document.getElementById('salary-sort');
    const resetButton = document.getElementById('reset-filters');
    const jobCount = document.getElementById('job-count');
    const emptyMessage = document.getElementById('empty-message');

    if (!jobsList) return;

    const esc = (s) => window.JFJobs
        ? window.JFJobs.esc(s)
        : String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    let favorites = new Set();
    try { favorites = new Set(JSON.parse(localStorage.getItem('careerFavorites') || '[]')); } catch (e) {}
    let jobs = [];

    /* ????? ?????? ? ??????? ??? */
    const modal = document.createElement('div');
    modal.className = 'career-modal';
    modal.innerHTML = `
        <div class="career-modal-content">
            <button class="career-modal-close" type="button">?</button>
            <div id="career-modal-body"></div>
        </div>
    `;
    document.body.appendChild(modal);
    const modalBody = modal.querySelector('#career-modal-body');

    function openModal(content) {
        modalBody.innerHTML = content;
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
    function closeModal() {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }
    modal.querySelector('.career-modal-close').addEventListener('click', closeModal);
    modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeModal(); });

    function fromApi(job) {
        return {
            id: job.id,
            title: job.title || '',
            company: job.company || job.company_name || '',
            city: job.city || job.location || '',
            type: job.work_style || '',
            salaryLabel: window.JFJobs ? window.JFJobs.fmtSalary(job.salary_min, job.salary_max) : '',
            description: job.description || ''
        };
    }

    function renderJobs(list) {
        jobsList.innerHTML = '';
        if (jobCount) jobCount.textContent = (window.JFJobs ? window.JFJobs.toFa(list.length) : list.length) + ' ???? ???? ???? ??';
        if (emptyMessage) emptyMessage.hidden = list.length > 0;

        if (!list.length) {
            jobsList.innerHTML = '<div class="career-no-result"><p>???????? ???? ?? ??? ?????? ???? ???.</p></div>';
            return;
        }

        list.forEach((job) => {
            const isFavorite = favorites.has(job.id);
            const card = document.createElement('article');
            card.className = 'career-job-card';
            card.innerHTML = `
                <div class="career-job-top">
                    <div class="career-company-icon">J</div>
                    <button class="career-favorite ${isFavorite ? 'active' : ''}" type="button"
                            data-favorite="${esc(job.id)}" aria-label="?????? ?? ?????????????">
                        ${isFavorite ? '?' : '?'}
                    </button>
                </div>
                <h3>${esc(job.title)}</h3>
                <p class="career-company">${esc(job.company)}</p>
                <div class="career-job-info">
                    <span>?? ${esc(job.city)}</span>
                    <span>?? ${esc(job.type)}</span>
                </div>
                <p class="career-salary">????: ${esc(job.salaryLabel)}</p>
                <button class="career-details-button" type="button" data-details="${esc(job.id)}">
                    ?????? ??????
                </button>
            `;
            jobsList.appendChild(card);
        });
    }

    let timer = null;
    async function load(delay) {
        clearTimeout(timer);
        if (delay) { timer = setTimeout(() => load(0), delay); return; }

        if (jobCount) jobCount.textContent = '?? ??? ????????...';
        const params = new URLSearchParams({ category, page_size: '100' });
        const word = (searchInput ? searchInput.value : '').trim();
        if (word) params.set('q', word);

        const styleMap = { onsite: '?????', remote: '???????', hybrid: '??????' };
        if (jobType && styleMap[jobType.value]) params.set('work_style', styleMap[jobType.value]);
        const sortMap = { default: 'newest', high: 'salary_desc', low: 'salary_asc' };
        params.set('ordering', sortMap[salarySort && salarySort.value] || 'newest');

        try {
            const data = await jfApiRequest('/api/jobs/list/?' + params.toString(), { auth: false });
            jobs = (data.results || []).map(fromApi);
            renderJobs(jobs);
        } catch (err) {
            jobs = [];
            jobsList.innerHTML = '<div class="career-no-result"><p>' + esc(err.message || '??? ?? ???????? ???????.') + '</p></div>';
            if (jobCount) jobCount.textContent = '??? ?? ???????? ???????';
            if (emptyMessage) emptyMessage.hidden = true;
        }
    }

    function toggleFavorite(id) {
        if (window.JFJobs && !window.JFJobs.requireSeeker()) return;
        const job = jobs.find((x) => x.id === id);
        const had = favorites.has(id);
        if (had) favorites.delete(id); else favorites.add(id);
        try { localStorage.setItem('careerFavorites', JSON.stringify([...favorites])); } catch (e) {}
        renderJobs(jobs);
        if (job && typeof window.JFNotify === 'function') {
            window.JFNotify(
                had ? '?? ????????????? ??? ??' : '?? ????????????? ????? ?? ??',
                job.title + ' - ' + job.company
            );
        }
        document.dispatchEvent(new Event('jf:favorites-changed'));
    }

    async function showJobDetails(id) {
        try {
            const job = await jfApiRequest('/api/jobs/detail/' + encodeURIComponent(id) + '/', { auth: false });
            openModal(`
                <h2>${esc(job.title)}</h2>
                <p><strong>????:</strong> ${esc(job.company || job.company_name || '')}</p>
                <p><strong>???:</strong> ${esc(job.city || job.location || '')}</p>
                <p><strong>??? ???????:</strong> ${esc(window.JFJobs ? window.JFJobs.employmentLabel(job.employment_type) : job.employment_type)}</p>
                <p><strong>?????? ????:</strong> ${esc(job.work_schedule || '?')}</p>
                <p><strong>??? ???:</strong> ${esc(job.work_style || '?')}</p>
                <p><strong>????:</strong> ${esc(window.JFJobs ? window.JFJobs.fmtSalary(job.salary_min, job.salary_max) : '')}</p>
                <p><strong>????? ???? ????:</strong> ${esc(job.experience_required || 0)} ???</p>
                <h3>?????? ?????? ????</h3>
                <p>${esc(job.description || '').replace(/\n/g, '<br>')}</p>
                <button class="career-apply-button" type="button" data-apply="${esc(job.id)}">
                    ????? ?????
                </button>
            `);
        } catch (err) {
            openModal('<h2>??? ?? ????? ????</h2><p>' + esc(err.message || '???? ???? ???.') + '</p>');
        }
    }

    jobsList.addEventListener('click', (event) => {
        const favoriteButton = event.target.closest('[data-favorite]');
        const detailsButton = event.target.closest('[data-details]');
        if (favoriteButton) { toggleFavorite(favoriteButton.dataset.favorite); return; }
        if (detailsButton) showJobDetails(detailsButton.dataset.details);
    });

    modalBody.addEventListener('click', (event) => {
        const apply = event.target.closest('[data-apply]');
        if (!apply) return;
        const job = jobs.find((x) => x.id === apply.dataset.apply) || { id: apply.dataset.apply };
        closeModal();
        if (window.JFJobs) window.JFJobs.openApply(job);
    });

    if (searchInput) searchInput.addEventListener('input', () => load(300));
    if (searchButton) searchButton.addEventListener('click', () => load(0));
    if (jobType) jobType.addEventListener('change', () => load(0));
    if (salarySort) salarySort.addEventListener('change', () => load(0));
    if (resetButton) {
        resetButton.addEventListener('click', () => {
            if (searchInput) searchInput.value = '';
            if (jobType) { jobType.value = 'all'; jobType.dispatchEvent(new Event('cs-sync')); }
            if (salarySort) { salarySort.value = 'default'; salarySort.dispatchEvent(new Event('cs-sync')); }
            load(0);
        });
    }

    load(0);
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
    // ===== LOAD EXISTING RESUME FOR EDITING =====
    const editingResumeId = new URLSearchParams(window.location.search).get("resume");

    async function loadResumeForEditing() {
        if (!editingResumeId) return;

        try {
            const data = await jfApiRequest(
                "/api/resumes/" + encodeURIComponent(editingResumeId) + "/",
                { auth: true }
            );

            let values = data.summary || {};

            if (typeof values === "string") {
                try {
                    values = JSON.parse(values);
                } catch {
                    values = {};
                }
            }

            Object.entries(values).forEach(function ([id, value]) {
                const field = document.getElementById(id);
                if (field) field.value = value || "";
            });

            openResume();
            updateResume();

            const saveButton = document.getElementById("resumeSave");
            if (saveButton) saveButton.textContent = "ذخیره تغییرات";

        } catch (error) {
            console.error("Resume loading error:", error);
            alert("بارگذاری اطلاعات رزومه ناموفق بود: " + (error.message || ""));
        }
    }

    if (editingResumeId) {
        loadResumeForEditing();
    }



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


    // ===== SAVE RESUME TO BACKEND =====

    const saveButton = document.getElementById("resumeSave");

    if (saveButton) {
        saveButton.addEventListener("click", async function () {
            const name = document.getElementById("resumeName").value.trim();
            const job = document.getElementById("resumeJob").value.trim();

            if (!name) {
                alert("لطفاً نام و نام خانوادگی را وارد کن.");
                document.getElementById("resumeName").focus();
                return;
            }

            if (!jfGetToken("access")) {
                alert("برای ذخیره رزومه ابتدا وارد حساب کاربری خودت شو.");
                return;
            }

            if (typeof html2pdf !== "function") {
                alert("کتابخانه ساخت PDF بارگذاری نشده است. اتصال اینترنت را بررسی و صفحه را دوباره باز کن.");
                return;
            }

            const oldText = saveButton.textContent;
            saveButton.disabled = true;
            saveButton.textContent = "در حال ساخت و ذخیره PDF...";

            try {
                updateResume();

                const formData = new FormData();
                const resumeData = {};

                [
                    "resumeName", "resumeJob", "resumePhone", "resumeEmail",
                    "resumeCity", "resumeLink", "resumeAbout", "resumeEducation",
                    "resumeExperience", "resumeSkills", "resumeLanguages"
                ].forEach(function (id) {
                    const field = document.getElementById(id);
                    resumeData[id] = field ? field.value.trim() : "";
                });

                const pdfBlob = await html2pdf()
                    .set({
                        margin: 8,
                        filename: "resume.pdf",
                        image: { type: "jpeg", quality: 0.98 },
                        html2canvas: { scale: 2, useCORS: true },
                        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
                    })
                    .from(document.getElementById("resumeCV"))
                    .outputPdf("blob");

                if (!pdfBlob || pdfBlob.size === 0) {
                    throw new Error("ساخت فایل PDF ناموفق بود.");
                }

                const safeName = (name + "-" + (job || "resume"))
                    .replace(/[\\/:*?"<>|]/g, "-")
                    .slice(0, 80);

                formData.append("title", safeName);
                formData.append("summary", JSON.stringify(resumeData));
                formData.append("file", pdfBlob, safeName + ".pdf");

                async function uploadResume(retry = true) {
                    const headers = { "Accept": "application/json" };
                    const access = jfGetToken("access");

                    if (access) {
                        headers["Authorization"] = "Bearer " + access;
                    }

                    const endpoint = editingResumeId
                        ? "/api/resumes/" + encodeURIComponent(editingResumeId) + "/"
                        : "/api/resumes/";

                    const response = await fetch(JF_API_BASE + endpoint, {
                        method: editingResumeId ? "PATCH" : "POST",
                        headers: headers,
                        body: formData
                    });

                    const data = await jfParseResponse(response);

                    if (response.status === 401 && retry && jfGetToken("refresh")) {
                        await jfRefreshTokens();
                        return uploadResume(false);
                    }

                    if (!response.ok) {
                        throw new Error(
                            jfPersianMessage(
                                data.detail || data.file || data.title,
                                "ذخیره رزومه انجام نشد. لطفاً اطلاعات و وضعیت ورود را بررسی کن."
                            )
                        );
                    }

                    return data;
                }

                const savedResume = await uploadResume();

                alert(editingResumeId ? "تغییرات رزومه با موفقیت ذخیره شد." : "رزومه با موفقیت در حساب کاربری ذخیره شد.");
                console.log("Saved resume:", savedResume);

            } catch (error) {
                console.error("Resume save error:", error);
                alert(error.message || "خطا در ذخیره رزومه.");
            } finally {
                saveButton.disabled = false;
                saveButton.textContent = oldText;
            }
        });
    }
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
   - احراز هویت: توکن‌های JWT از بک‌اند  | ویرایش‌های محلی پروفایل: jf_profiles
   ========================================================= */
const JF = (() => {
  const PROFILES = 'jf_profiles';

  const read = (store, key, fallback) => {
    try { const v = JSON.parse(store.getItem(key)); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  };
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

  return {
    PROVINCES, ACTIVITIES, esc, profilePage,

    /* نشست واقعی فقط با توکن معتبر از بک‌اند hoạt می‌کند؛ جزئیات محلی از jf_profiles تکمیل می‌شود */
    get() {
      if (!jfGetToken('access') && !jfGetToken('refresh')) return null;
      const s = jfReadSession();
      if (!s) return null;

      const mobile = s.mobile || '';
      const email = s.email || '';
      const key = mobile || email || s.id || '';

      return Object.assign({}, { name: s.name || '', id: s.id || '' }, readProfiles()[key] || {},
        { role: s.role || 'seeker', mobile, email, _key: key });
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
        const s = jfReadSession();
        if (s) {
          s.name = u.name;
          jfSaveSession(s, jfIsRemembered());
        }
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

    /* تغییر رمز فعلاً در بک‌اند پیاده‌سازی نشده؛ رمز در مرورگر ذخیره نمی‌شود */
    async changePassword(u, oldPass, newPass) {
      return 'تغییر رمز عبور فعلاً از طریق سرور فعال نیست.';
    },

    deleteAccount(u) {
      const all = readProfiles();
      delete all[u._key];
      localStorage.setItem(PROFILES, JSON.stringify(all));
      this.logout();
    },

    logout() {
      jfClearAuth();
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
    loginText = loginText || 'برای انجام این کار، لطفاً ابتدا وارد حساب کاربری خود شوید.';
    employerText = employerText || 'این کار فقط با حساب کارجو انجام می‌شود.';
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
  window.JFJobsRequireSeeker = requireSeeker;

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

    /* ۲) «ارسال رزومه» در index.html (مشاغل ویژه) و jobs.html → بک‌اند */
    const apply = e.target.closest('.jobs-section .job-action button, .jb-apply');
    if (apply && !apply.closest('.career-page')) {
      e.stopPropagation();
      e.preventDefault();
      if (window.JFJobs) window.JFJobs.openApplyForCard(apply);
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

    function badge() {
        const u = JF.get();
        const heart = $1('.header-left .icon-btn[aria-label="?????????????"]');
        if (!u || !heart) return;
        let companies = [], career = [];
        try { companies = JSON.parse(localStorage.getItem('jf_company_favorites_' + u._key) || '[]'); } catch {}
        try { career = JSON.parse(localStorage.getItem('careerFavorites') || '[]'); } catch {}
        const careerJobFavs = career.filter((id) => typeof id === 'string').length;
        const n = (u.favorites || []).length + companies.length + careerJobFavs;
        let b = $1('.company-fav-count', heart);
        if (!b && n) {
            b = document.createElement('span');
            b.className = 'company-fav-count';
            heart.appendChild(b);
        }
        if (b) {
            b.textContent = n.toLocaleString('fa-IR');
            b.hidden = !n;
        }
    }

    document.addEventListener('DOMContentLoaded', badge);
    document.addEventListener('jf:favorites-changed', badge);
})();

/* =========================================================
   JFJobs — آگهی‌ها، جزئیات، درخواست و پنل کارفرما (بک‌اند واقعی)
   ========================================================= */
window.JFJobs = (() => {
  const MILLION = 1000000;
  const CARD_COLORS = ['jb-pink', 'jb-green', 'jb-blue', 'jb-peach', 'jb-grey', 'jb-lilac'];
  const EMPLOYMENT = {
    full_time: 'تمام وقت',
    part_time: 'پاره وقت',
    remote: 'دورکاری',
    contract: 'قراردادی'
  };
  const APP_STATUS = {
    pending: 'در انتظار بررسی',
    reviewed: 'بررسی شده',
    accepted: 'پذیرفته شده',
    rejected: 'رد شده'
  };
  const JOB_STATUS = { active: 'فعال', draft: 'پیش‌نویس', closed: 'بسته شده' };

  const esc = (s) => JF.esc(s);
  const toFa = (n) => String(n == null ? '' : n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
  const employmentLabel = (v) => EMPLOYMENT[v] || v || '';
  const fmtSalary = (min, max) => {
    if (min == null && max == null) return 'حقوق توافقی';
    const m = (v) => {
      const x = Number(v) / MILLION;
      return toFa(Number.isInteger(x) ? x : Number(x.toFixed(1)));
    };
    if (min != null && max != null && Number(min) !== Number(max)) {
      return `${m(min)} تا ${m(max)} میلیون تومان`;
    }
    return `${m(min != null ? min : max)} میلیون تومان`;
  };
  const fmtDate = (iso) => {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'short', day: 'numeric' })
        .format(new Date(iso));
    } catch (e) { return ''; }
  };
  const relativeDate = (iso) => {
    if (!iso) return '';
    const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    if (!Number.isFinite(diff) || diff < 0) return fmtDate(iso);
    if (diff === 0) return 'امروز';
    return `${toFa(diff)} روز پیش`;
  };
  const requireSeeker = () => window.JFJobsRequireSeeker ? window.JFJobsRequireSeeker() : JF.get();
  const notify = (title, text) => { if (typeof window.JFNotify === 'function') window.JFNotify(title, text); };

  const appliedIds = new Set();
  let pageState = { nextPage: null, seq: 0, promo: null };
  let detailModal = null;
  let detailBody = null;

  function ensureDetailModal() {
    if (detailModal) return detailModal;
    detailModal = document.createElement('div');
    detailModal.className = 'career-modal';
    detailModal.innerHTML =
      '<div class="career-modal-content">' +
        '<button class="career-modal-close" type="button">×</button>' +
        '<div id="jfJobDetailBody"></div>' +
      '</div>';
    document.body.appendChild(detailModal);
    detailBody = detailModal.querySelector('#jfJobDetailBody');
    detailModal.querySelector('.career-modal-close').addEventListener('click', closeDetailModal);
    detailModal.addEventListener('click', (e) => { if (e.target === detailModal) closeDetailModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDetailModal(); });
    return detailModal;
  }
  function openDetailModal(html) {
    ensureDetailModal();
    detailBody.innerHTML = html;
    detailModal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
  function closeDetailModal() {
    if (!detailModal) return;
    detailModal.classList.remove('active');
    document.body.style.overflow = '';
  }

  function openDialog(html) {
    const d = document.createElement('dialog');
    d.className = 'jf-gate jf-job-dialog';
    d.innerHTML = '<div class="jf-gate-box">' + html + '</div>';
    document.body.appendChild(d);
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => d.remove());
    d.showModal();
    return d;
  }

  function paintAppliedButtons() {
    document.querySelectorAll('[data-job-apply]').forEach((btn) => {
      const applied = appliedIds.has(btn.dataset.jobApply);
      btn.disabled = applied;
      btn.textContent = applied ? 'درخواست ارسال شده' : 'ارسال رزومه';
      btn.classList.toggle('is-applied', applied);
    });
  }

  async function loadApplied() {
    const user = JF.get();
    appliedIds.clear();
    if (!user || user.role !== 'seeker') { paintAppliedButtons(); return; }
    try {
      const data = await jfApiRequest('/api/jobs/my-applications/?page_size=100', { auth: true });
      (data.results || []).forEach((a) => {
        const id = a.job && typeof a.job === 'object' ? a.job.id : a.job;
        if (id) appliedIds.add(String(id));
      });
      paintAppliedButtons();
    } catch (err) {
      /* نشست منقضی توسط jfSyncSession رسیدگی می‌شود */
    }
  }

  function paintFavorites() {
    const user = JF.get();
    const favs = (user && user.role === 'seeker' && Array.isArray(user.favorites)) ? user.favorites : [];
    document.querySelectorAll('.jb-like').forEach((btn) => {
      const card = btn.closest('.jb-card');
      if (!card) return;
      const key = ((card.querySelector('h3')?.textContent || '') + '|' +
        (card.querySelector('.jb-role p')?.textContent || '')).trim();
      btn.classList.toggle('is-liked', favs.some((f) => f.id === key));
    });
  }

  function createJobCard(job, index) {
    const card = document.createElement('article');
    const company = job.company || job.company_name || 'شرکت';
    const logo = job.company_logo ? `<img src="${esc(job.company_logo)}" alt="${esc(company)}">` : '';
    const salary = fmtSalary(job.salary_min, job.salary_max);
    const deadline = job.deadline ? `<li class="clock">مهلت: ${esc(fmtDate(job.deadline))}</li>` : '';
    const tags = [
      employmentLabel(job.employment_type),
      job.work_style,
      job.work_schedule,
      job.experience_required ? `حداقل ${toFa(job.experience_required)} سال سابقه` : 'بدون سابقه'
    ].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join('');

    card.className = 'jb-card ' + CARD_COLORS[index % CARD_COLORS.length];
    card.dataset.jobId = esc(job.id || '');
    card.dataset.category = esc(job.category || '');
    card.tabIndex = 0;
    card.setAttribute('aria-label', esc(job.title || 'آگهی شغلی'));
    card.innerHTML = `
      <div class="jb-salary">${esc(salary)} <small>/ ماه</small></div>
      <div class="jb-role">
        <div><h3>${esc(job.title || '')}</h3><p>${esc(company)}</p></div>
        <div class="jb-logo">${logo}</div>
      </div>
      <ul class="jb-meta">
        <li class="pin">${esc(job.city || job.location || '')}</li>
        <li class="clock">${esc(relativeDate(job.created_at))}</li>
        ${deadline}
      </ul>
      <div class="jb-tags">${tags}</div>
      <div class="jb-actions">
        <button class="jb-apply" type="button" data-job-apply="${esc(job.id || '')}">ارسال رزومه</button>
        <button class="jb-like" type="button" aria-label="ذخیره آگهی"></button>
      </div>
    `;
    return card;
  }

  function showBannerError(emptyEl, message) {
    emptyEl.hidden = false;
    emptyEl.textContent = '';
    const text = document.createElement('div');
    text.textContent = message || JF_MESSAGES.generic;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'jb-search-submit';
    retry.style.marginTop = '14px';
    retry.textContent = 'تلاش دوباره';
    retry.addEventListener('click', () => load(1));
    emptyEl.append(text, retry);
  }

  function ensureLoadMoreButton() {
    let wrap = document.getElementById('jbMoreWrap');
    if (!wrap) {
      const grid = document.querySelector('.jb-grid');
      if (!grid || !grid.parentElement) return null;
      wrap = document.createElement('div');
      wrap.id = 'jbMoreWrap';
      wrap.style.cssText = 'text-align:center;margin-top:22px';
      wrap.innerHTML = '<button type="button" class="jb-search-submit" id="jbLoadMore" hidden>نمایش آگهی‌های بیشتر</button>';
      grid.parentElement.appendChild(wrap);
      wrap.querySelector('button').addEventListener('click', () => {
        if (pageState.nextPage) load(pageState.nextPage);
      });
    }
    return wrap.querySelector('button');
  }

  function setLoadMore(nextPage) {
    pageState.nextPage = nextPage || null;
    const btn = ensureLoadMoreButton();
    if (!btn) return;
    btn.hidden = !pageState.nextPage;
    btn.disabled = false;
    btn.textContent = 'نمایش آگهی‌های بیشتر';
  }

  async function load(page) {
    const grid = document.querySelector('.jb-grid');
    const countEl = document.getElementById('jbCount');
    const emptyEl = document.getElementById('jbEmpty');
    if (!grid || !emptyEl || !window.JFJobsFilters) return;

    const seq = ++pageState.seq;
    const first = page === 1;
    if (first) {
      grid.querySelectorAll('.jb-card').forEach((c) => c.remove());
      if (pageState.promo && pageState.promo.parentNode) pageState.promo.remove();
      emptyEl.hidden = false;
      emptyEl.textContent = 'در حال بارگذاری آگهی‌ها...';
      if (countEl) countEl.textContent = 'در حال بارگذاری...';
      setLoadMore(null);
    } else {
      const btn = document.getElementById('jbLoadMore');
      if (btn) { btn.disabled = true; btn.textContent = 'در حال بارگذاری...'; }
    }

    const params = window.JFJobsFilters.collect(page);
    try {
      const data = await jfApiRequest('/api/jobs/list/?' + params.toString(), { auth: false });
      if (seq !== pageState.seq) return;
      const results = data.results || [];
      const offset = (page - 1) * 10;
      const frag = document.createDocumentFragment();

      results.forEach((job, i) => {
        frag.appendChild(createJobCard(job, offset + i));
        if (first && i === 1 && pageState.promo) frag.appendChild(pageState.promo);
      });
      if (first && results.length === 1 && pageState.promo) frag.appendChild(pageState.promo);
      grid.insertBefore(frag, emptyEl);
      emptyEl.hidden = true;

      if (countEl) countEl.textContent = (data.count || results.length || !first)
        ? `${toFa(data.count)} شغل پیدا شد`
        : 'شغلی پیدا نشد';
      if (first && !results.length) {
        emptyEl.hidden = false;
        emptyEl.textContent = 'شغلی با این مشخصات پیدا نشد.';
      }
      setLoadMore(data.next ? page + 1 : null);
      paintFavorites();
      paintAppliedButtons();
    } catch (err) {
      if (seq !== pageState.seq) return;
      if (countEl) countEl.textContent = 'خطا در بارگذاری آگهی‌ها';
      showBannerError(emptyEl, err.message);
      setLoadMore(null);
    }
  }

  async function showJobDetail(id) {
    if (!id) return;
    openDetailModal('<p>در حال بارگذاری جزئیات آگهی...</p>');
    try {
      const job = await jfApiRequest('/api/jobs/detail/' + encodeURIComponent(id) + '/', { auth: false });
      const company = job.company || job.company_name || '';
      const applied = appliedIds.has(String(job.id));
      openDetailModal(`
        <h2>${esc(job.title || '')}</h2>
        <p><strong>شرکت:</strong> ${esc(company)}</p>
        <p><strong>شهر:</strong> ${esc(job.city || job.location || '')}</p>
        <p><strong>نوع استخدام:</strong> ${esc(employmentLabel(job.employment_type))}</p>
        <p><strong>برنامه کاری:</strong> ${esc(job.work_schedule || '—')}</p>
        <p><strong>سبک کار:</strong> ${esc(job.work_style || '—')}</p>
        <p><strong>حقوق:</strong> ${esc(fmtSalary(job.salary_min, job.salary_max))}</p>
        <p><strong>سابقه مورد نیاز:</strong> ${toFa(job.experience_required || 0)} سال</p>
        ${job.deadline ? `<p><strong>مهلت ارسال:</strong> ${esc(fmtDate(job.deadline))}</p>` : ''}
        <h3>درباره موقعیت شغلی</h3>
        <p>${esc(job.description || '').replace(/\n/g, '<br>')}</p>
        <button class="career-apply-button" type="button" data-jf-apply="${esc(job.id)}" ${applied ? 'disabled' : ''}>
          ${applied ? 'درخواست ارسال شده' : 'ارسال رزومه'}
        </button>
      `);
      const btn = detailBody.querySelector('[data-jf-apply]');
      if (btn && !applied) {
        btn.addEventListener('click', () => {
          closeDetailModal();
          openApply({ id: job.id, title: job.title, company });
        });
      }
    } catch (err) {
      openDetailModal('<h2>خطا در نمایش آگهی</h2><p>' + esc(err.message || JF_MESSAGES.notFound) + '</p>');
    }
  }

  function openApplyForCard(btn) {
    const card = btn.closest('.job-card, .jb-card');
    const id = btn.dataset.jobApply || (card && card.dataset.jobId);
    const title = (card && card.querySelector('h3')?.textContent.trim()) || 'این آگهی';
    if (!window.JFJobsRequireSeeker(
      'برای ارسال رزومه جهت موقعیت «' + title + '»، لطفاً ابتدا وارد حساب کاربری خود شوید.',
      'شما با حساب کارفرما وارد شده‌اید. برای ارسال رزومه با حساب کارجو وارد شوید.'
    )) return;
    if (id && appliedIds.has(String(id))) {
      notify('درخواست قبلاً ثبت شده', 'شما قبلاً برای این آگهی درخواست ثبت کرده‌اید.');
      return;
    }
    openApply(id ? { id, title } : null);
  }

  async function openApply(job) {
    if (!requireSeeker()) return;
    if (!job || !job.id) { notify('خطا', 'آگهی مورد نظر یافت نشد.'); return; }
    if (appliedIds.has(String(job.id))) {
      notify('درخواست قبلاً ثبت شده', 'شما قبلاً برای این آگهی درخواست ثبت کرده‌اید.');
      return;
    }

    let title = job.title || '';
    let company = job.company || '';
    if (!title) {
      try {
        const detail = await jfApiRequest('/api/jobs/detail/' + encodeURIComponent(job.id) + '/', { auth: false });
        title = detail.title;
        company = detail.company || detail.company_name || '';
      } catch (err) {
        notify('خطا', err.message);
        return;
      }
    }

    let resumes = [];
    let resumeNote = '';
    try {
      const data = await jfApiRequest('/api/resumes/?page_size=100', { auth: true });
      resumes = (data.results || []).filter((r) => r.is_active !== false);
    } catch (err) {
      if (err.kind === 'auth') return;
      resumeNote = 'رزومه پیش‌فرض شما به‌طور خودکار استفاده می‌شود.';
    }
    const defaultResume = resumes.find((r) => r.is_default) || resumes[0];

    const d = openDialog(`
      <h2>ارسال رزومه</h2>
      <p class="pf-note">آگهی: <b>${esc(title)}</b>${company ? ' — ' + esc(company) : ''}</p>
      ${resumeNote ? `<p class="pf-note">${esc(resumeNote)}</p>` : ''}
      <form id="jfApplyForm" class="pf-grid" style="margin-top:16px">
        ${resumes.length ? `
          <label class="pf-field full">رزومه
            <select name="resume">
              ${resumes.map((r) => `<option value="${esc(r.id)}" ${defaultResume && r.id === defaultResume.id ? 'selected' : ''}>${esc(r.title || 'رزومه')}${r.is_default ? ' (پیش‌فرض)' : ''}</option>`).join('')}
            </select>
          </label>` : ''}
        <label class="pf-field full">متن معرفی (اختیاری)
          <textarea name="cover_letter" placeholder="چند جمله درباره خودتان و تجربه‌تان بنویسید..."></textarea>
        </label>
        <div class="pf-field full pf-row" style="margin-top:6px">
          <button class="pf-btn" type="submit" id="jfApplySubmit">ارسال درخواست</button>
          <button class="pf-btn ghost" type="button" data-close>انصراف</button>
        </div>
        <p class="pf-err full" id="jfApplyErr" hidden></p>
      </form>
    `);

    const form = d.querySelector('#jfApplyForm');
    const submit = d.querySelector('#jfApplySubmit');
    const errEl = d.querySelector('#jfApplyErr');
    d.querySelector('[data-close]').addEventListener('click', () => d.close());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.hidden = true;
      submit.disabled = true;
      submit.textContent = 'در حال ارسال...';

      const body = {
        job: job.id,
        cover_letter: (form.elements.cover_letter.value || '').trim()
      };
      const resumeSelect = form.elements.resume;
      if (resumeSelect && resumeSelect.value) body.resume = resumeSelect.value;

      try {
        await jfApiRequest('/api/jobs/apply/', { method: 'POST', body, auth: true });
        appliedIds.add(String(job.id));
        paintAppliedButtons();
        d.close();
        notify('درخواست ارسال شد', 'درخواست شما برای «' + title + '» با موفقیت ثبت شد.');
        document.dispatchEvent(new Event('jf:applications-changed'));
      } catch (err) {
        if (err.kind === 'auth') { d.close(); return; }
        errEl.hidden = false;
        errEl.textContent = err.message;
        const jobErr = err.data && err.data.job ? jfFirstMessage(err.data.job) : '';
        if (/قبلاً/.test(jobErr)) {
          appliedIds.add(String(job.id));
          paintAppliedButtons();
        } else {
          submit.disabled = false;
          submit.textContent = 'ارسال درخواست';
        }
      }
    });
  }

  function initJobsPage() {
    const grid = document.querySelector('.jb-grid');
    const form = document.getElementById('jbFilters');
    if (!grid || !form) return;

    if (!pageState.promo) {
      const promo = grid.querySelector('.jb-promo');
      if (promo) { promo.remove(); pageState.promo = promo; }
    }
    grid.addEventListener('click', (e) => {
      if (e.target.closest('button, a, input, label')) return;
      const card = e.target.closest('.jb-card');
      if (card && card.dataset.jobId) showJobDetail(card.dataset.jobId);
    });
    grid.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('.jb-card');
      if (!card || !card.dataset.jobId) return;
      e.preventDefault();
      showJobDetail(card.dataset.jobId);
    });
    load(1);
    loadApplied();
  }

  function createFeaturedCard(job, index) {
    const card = document.createElement('div');
    card.className = 'job-card ' + ['co-digikala', 'co-snapp', 'co-fanava', 'co-tapsi', 'co-divar'][index % 5];
    card.dataset.jobId = esc(job.id || '');
    const company = job.company || job.company_name || 'شرکت';
    const logo = job.company_logo ? `<img src="${esc(job.company_logo)}" alt="${esc(company)}">` : '';
    const tags = [esc(job.work_style || ''), esc(job.category || ''), job.experience_required ? `${toFa(job.experience_required)} سال سابقه` : 'بدون سابقه']
      .filter(Boolean).map((t) => `<span>${t}</span>`).join('');
    card.innerHTML = `
      <div class="company">
        <div class="company-logo">${logo}</div>
        <span class="company-name">${esc(company)}</span>
      </div>
      <div class="job-info">
        <h3>${esc(job.title || '')}</h3>
        <div class="job-meta">
          <span>📍 ${esc(job.city || job.location || '')}</span>
          <span class="chip chip-fulltime">${esc(employmentLabel(job.employment_type))}</span>
          <span class="chip chip-onsite">${esc(job.work_style || '')}</span>
        </div>
        <div class="job-salary">${esc(fmtSalary(job.salary_min, job.salary_max))}</div>
        <div class="job-tags">${tags}</div>
      </div>
      <div class="job-action">
        <button type="button" data-job-apply="${esc(job.id || '')}">ارسال رزومه</button>
        <small>${esc(relativeDate(job.created_at))}</small>
      </div>
    `;
    return card;
  }

  async function initFeatured() {
    const section = document.querySelector('.jobs-section');
    if (!section || !section.querySelector('.section-title')) return;

    // فقط کارت‌های API قبلی را حذف می‌کنیم؛ کارت‌های ثابت باقی می‌مانند.
    section.querySelectorAll('[data-api-featured="true"]').forEach((card) => card.remove());

    const firstStaticCard = section.querySelector('.job-card');
    const note = document.createElement('p');
    note.className = 'pf-note';
    note.style.cssText = 'margin:10px 15px';
    note.textContent = 'در حال بارگذاری مشاغل ویژه...';

    if (firstStaticCard) {
      section.insertBefore(note, firstStaticCard);
    } else {
      section.appendChild(note);
    }

    try {
      const data = await jfApiRequest('/api/jobs/list/?page_size=5', { auth: false });
      note.remove();

      const results = data.results || [];

      results.forEach((job, i) => {
        const card = createFeaturedCard(job, i);
        card.dataset.apiFeatured = 'true';

        if (firstStaticCard) {
          section.insertBefore(card, firstStaticCard);
        } else {
          section.appendChild(card);
        }
      });

      if (results.length) {
        loadApplied();
      }
    } catch (err) {
      note.remove();
      console.warn('Featured jobs API unavailable; keeping static cards.', err);
    }
  }
  function paintMyJobs(list) {
    const box = document.getElementById('pfAdsList');
    if (!box) return;
    if (!list.length) {
      box.innerHTML = '<p class="pf-note">هنوز آگهی‌ای ثبت نکرده‌اید.</p>';
      return;
    }
    box.innerHTML = list.map((job) => {
      const status = JOB_STATUS[job.status] || job.status || '';
      const isActive = job.status === 'active';
      const action = isActive
        ? `<button type="button" class="pf-btn ghost" data-job-status="${esc(job.id)}" data-next="closed">بستن آگهی</button>`
        : `<button type="button" class="pf-btn" data-job-status="${esc(job.id)}" data-next="active">فعال‌سازی</button>`;
      return `
        <div class="pf-item">
          <div>
            <b>${esc(job.title || '')}</b>
            <small>${esc(job.city || job.location || '')} · ${esc(fmtSalary(job.salary_min, job.salary_max))} · ${esc(fmtDate(job.created_at))}</small>
          </div>
          <div class="pf-row">
            <span class="pf-chip ${isActive ? '' : 'wait'}">${esc(status)}</span>
            ${action}
          </div>
        </div>`;
    }).join('');
  }

  async function loadMyJobs() {
    const errEl = document.getElementById('pfAdsErr');
    if (errEl) errEl.hidden = true;
    const box = document.getElementById('pfAdsList');
    if (box) box.innerHTML = '<p class="pf-note">در حال بارگذاری آگهی‌ها...</p>';
    try {
      const data = await jfApiRequest('/api/jobs/my-jobs/?page_size=100', { auth: true });
      const jobs = data.results || [];
      paintMyJobs(jobs);
      await loadReceivedApplications(jobs);
    } catch (err) {
      if (err.kind === 'auth') return;
      if (box) box.innerHTML = '';
      if (errEl) { errEl.hidden = false; errEl.textContent = err.message; }
    }
  }

  function paintReceivedApplications(applications, jobs) {
    const box = document.getElementById('pfReceivedAppsList');
    if (!box) return;

    if (!applications.length) {
      box.innerHTML = '<p class="pf-note">\u0647\u0646\u0648\u0632 \u062f\u0631\u062e\u0648\u0627\u0633\u062a\u06cc \u0628\u0631\u0627\u06cc \u0622\u06af\u0647\u06cc\u200c\u0647\u0627\u06cc \u0634\u0645\u0627 \u062b\u0628\u062a \u0646\u0634\u062f\u0647 \u0627\u0633\u062a.</p>';
      return;
    }

    const labels = {
      pending: '\u062f\u0631 \u0627\u0646\u062a\u0638\u0627\u0631 \u0628\u0631\u0631\u0633\u06cc',
      reviewed: '\u0628\u0631\u0631\u0633\u06cc \u0634\u062f\u0647',
      accepted: '\u067e\u0630\u06cc\u0631\u0641\u062a\u0647 \u0634\u062f\u0647',
      rejected: '\u0631\u062f \u0634\u062f\u0647'
    };

    box.innerHTML = applications.map((app) => {
      const jobId = typeof app.job === 'object' ? app.job.id : app.job;
      const job = jobs.find((item) => String(item.id) === String(jobId));
      const status = labels[app.status] || app.status || '\u0646\u0627\u0645\u0634\u062e\u0635';

      const actionButton = (next, label, style = '') =>
        `<button type="button" class="pf-btn ${style}" data-application-status="${esc(app.id)}" data-next="${next}">${label}</button>`;

      let actions = '';
      if (app.status === 'pending') {
        actions = actionButton('reviewed', '\u0628\u0631\u0631\u0633\u06cc \u0634\u062f', 'ghost')
          + actionButton('accepted', '\u067e\u0630\u06cc\u0631\u0641\u062a\u0646')
          + actionButton('rejected', '\u0631\u062f \u06a9\u0631\u062f\u0646', 'ghost');
      } else if (app.status === 'reviewed') {
        actions = actionButton('accepted', '\u067e\u0630\u06cc\u0631\u0641\u062a\u0646')
          + actionButton('rejected', '\u0631\u062f \u06a9\u0631\u062f\u0646', 'ghost');
      }

      return `
        <div class="pf-item" style="align-items:flex-start; flex-direction:column; gap:10px">
          <div>
            <b>${esc(app.candidate_name || '\u0646\u0627\u0645\u0634\u062e\u0635')}</b>
            <small>${esc(app.candidate_email || '')}</small>
            <small>\u0622\u06af\u0647\u06cc: ${esc(job ? job.title : '\u0622\u06af\u0647\u06cc \u062b\u0628\u062a\u200c\u0634\u062f\u0647')}</small>
            <small>\u062a\u0627\u0631\u06cc\u062e \u062f\u0631\u062e\u0648\u0627\u0633\u062a: ${esc(fmtDate(app.applied_at))}</small>
          </div>
          <div>
            <b>\u0645\u062a\u0646 \u062f\u0631\u062e\u0648\u0627\u0633\u062a:</b>
            <p style="white-space:pre-wrap; margin:6px 0">${esc(app.cover_letter || '\u0645\u062a\u0646\u06cc \u062b\u0628\u062a \u0646\u0634\u062f\u0647 \u0627\u0633\u062a.')}</p>
          </div>
          <div class="pf-row" style="flex-wrap:wrap">
            <span class="pf-chip ${app.status === 'pending' ? 'wait' : ''}">${esc(status)}</span>
            ${actions}
          </div>
        </div>`;
    }).join('');
  }

  async function loadReceivedApplications(jobs) {
    const box = document.getElementById('pfReceivedAppsList');
    const errEl = document.getElementById('pfReceivedAppsErr');
    if (!box) return;

    if (errEl) errEl.hidden = true;
    box.innerHTML = '<p class="pf-note">\u062f\u0631 \u062d\u0627\u0644 \u0628\u0627\u0631\u06af\u0630\u0627\u0631\u06cc \u062f\u0631\u062e\u0648\u0627\u0633\u062a\u200c\u0647\u0627...</p>';

    try {
      const data = await jfApiRequest(
        '/api/jobs/applications/received/?page_size=100',
        { auth: true }
      );
      paintReceivedApplications(data.results || [], jobs);
    } catch (err) {
      if (err.kind === 'auth') return;
      box.innerHTML = '';
      if (errEl) {
        errEl.hidden = false;
        errEl.textContent = err.message;
      }
    }
  }

  function openCreateJobDialog() {
    const user = JF.get();
    if (!user || user.role !== 'employer') {
      notify('دسترسی محدود', 'فقط حساب کارفرما به این بخش دسترسی دارد.');
      return;
    }
    const categories = [
      ['', 'انتخاب کنید'], ['programming', 'برنامه‌نویسی و IT'], ['marketing', 'بازاریابی و فروش'],
      ['design', 'طراحی و گرافیک'], ['finance', 'مالی و حسابداری'], ['engineering', 'مهندسی'],
      ['management', 'مدیریت و منابع انسانی'], ['economics', 'اقتصاد و مدیریت'],
      ['architecture', 'معماری و عمران'], ['education', 'آموزش و پژوهش'],
      ['photography', 'عکاسی و تصویربرداری'], ['other', 'سایر دسته‌ها']
    ];
    const selectOptions = (items) => items.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');

    const d = openDialog(`
      <h2>ثبت آگهی جدید</h2>
      <form id="jfCreateJobForm" class="pf-grid" style="margin-top:18px">
        <label class="pf-field full">عنوان آگهی<input name="title" required maxlength="200" placeholder="مثلاً توسعه‌دهنده فرانت‌اند"></label>
        <label class="pf-field full">توضیحات آگهی<textarea name="description" required placeholder="وظایف، شرایط و مزایای این موقعیت شغلی را بنویسید..."></textarea></label>
        <label class="pf-field">نوع استخدام
          <select name="employment_type">
            ${selectOptions([['full_time', 'تمام وقت'], ['part_time', 'پاره وقت'], ['remote', 'دورکاری'], ['contract', 'قراردادی']])}
          </select>
        </label>
        <label class="pf-field">دسته‌بندی شغلی
          <select name="category">${selectOptions(categories)}</select>
        </label>
        <label class="pf-field">برنامه کاری
          <select name="work_schedule">
            ${selectOptions([['', 'انتخاب کنید'], ['تمام وقت', 'تمام وقت'], ['پاره وقت', 'پاره وقت'], ['کارآموزی', 'کارآموزی'], ['پروژه‌ای', 'پروژه‌ای'], ['داوطلبانه', 'داوطلبانه']])}
          </select>
        </label>
        <label class="pf-field">سبک کار
          <select name="work_style">
            ${selectOptions([['', 'انتخاب کنید'], ['حضوری', 'حضوری'], ['دورکاری', 'دورکاری'], ['ترکیبی', 'ترکیبی']])}
          </select>
        </label>
        <label class="pf-field">حداقل حقوق (میلیون تومان)<input name="salary_min" type="number" min="0" step="0.5" inputmode="decimal" placeholder="اختیاری"></label>
        <label class="pf-field">حداکثر حقوق (میلیون تومان)<input name="salary_max" type="number" min="0" step="0.5" inputmode="decimal" placeholder="اختیاری"></label>
        <label class="pf-field">محل کار<input name="location" required maxlength="200" placeholder="مثلاً تهران"></label>
        <label class="pf-field">سابقه مورد نیاز (سال)<input name="experience_required" type="number" min="0" value="0"></label>
        <label class="pf-field full">تاریخ انقضا (اختیاری)<input name="deadline" type="date"></label>
        <div class="pf-field full pf-row" style="margin-top:6px">
          <button class="pf-btn" type="submit" id="jfCreateJobSubmit">ثبت آگهی</button>
          <button class="pf-btn ghost" type="button" data-close>انصراف</button>
        </div>
        <p class="pf-err full" id="jfCreateJobErr" hidden></p>
      </form>
    `);

    const form = d.querySelector('#jfCreateJobForm');
    const submit = d.querySelector('#jfCreateJobSubmit');
    const errEl = d.querySelector('#jfCreateJobErr');
    d.querySelector('[data-close]').addEventListener('click', () => d.close());

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.hidden = true;
      const val = (name) => (form.elements[name].value || '').trim();
      const min = val('salary_min');
      const max = val('salary_max');

      if (min !== '' && max !== '' && Number(min) > Number(max)) {
        errEl.hidden = false;
        errEl.textContent = 'حداکثر حقوق نمی‌تواند کمتر از حداقل حقوق باشد.';
        return;
      }

      const body = {
        title: val('title'),
        description: val('description'),
        employment_type: val('employment_type'),
        category: val('category'),
        work_schedule: val('work_schedule'),
        work_style: val('work_style'),
        location: val('location'),
        experience_required: Number(val('experience_required')) || 0
      };
      if (min !== '') body.salary_min = String(Math.round(Number(min) * MILLION));
      if (max !== '') body.salary_max = String(Math.round(Number(max) * MILLION));
      if (val('deadline')) body.deadline = val('deadline');

      submit.disabled = true;
      submit.textContent = 'در حال ثبت...';
      try {
        const created = await jfApiRequest('/api/jobs/create/', { method: 'POST', body, auth: true });
        /* آگهی‌های تازه پیش‌نویس‌اند؛ فعال‌سازی تا در فهرست عمومی نمایش داده شوند */
        let activeError = '';
        try {
          await jfApiRequest(`/api/jobs/my-jobs/${encodeURIComponent(created.id)}/status/`, {
            method: 'PATCH', body: { status: 'active' }, auth: true
          });
        } catch (e) { activeError = e.message; }
        d.close();
        await loadMyJobs();
        notify(
          'آگهی ثبت شد',
          activeError
            ? 'آگهی ذخیره شد، اما فعال‌سازی آن با خطا مواجه شد: ' + activeError
            : 'آگهی شما فعال شد و در فهرست مشاغل نمایش داده می‌شود.'
        );
      } catch (err) {
        if (err.kind === 'auth') { d.close(); return; }
        errEl.hidden = false;
        errEl.textContent = err.message;
      } finally {
        submit.disabled = false;
        submit.textContent = 'ثبت آگهی';
      }
    });
  }

  function initEmployerPanel() {
    const pane = document.getElementById('ads');
    if (!pane) return;
    pane.querySelectorAll('.pf-item, .pf-note').forEach((el) => el.remove());
    let list = document.getElementById('pfAdsList');
    if (!list) {
      list = document.createElement('div');
      list.id = 'pfAdsList';
      list.className = 'pf-list';
      pane.appendChild(list);
    }
    let errEl = document.getElementById('pfAdsErr');
    if (!errEl) {
      errEl = document.createElement('p');
      errEl.id = 'pfAdsErr';
      errEl.className = 'pf-err';
      errEl.hidden = true;
      pane.appendChild(errEl);
    }
    let receivedTitle = document.getElementById('pfReceivedAppsTitle');
    if (!receivedTitle) {
      receivedTitle = document.createElement('h3');
      receivedTitle.id = 'pfReceivedAppsTitle';
      receivedTitle.textContent = '\u062f\u0631\u062e\u0648\u0627\u0633\u062a\u200c\u0647\u0627\u06cc \u062f\u0631\u06cc\u0627\u0641\u062a\u06cc';
      receivedTitle.style.margin = '28px 0 12px';
      pane.appendChild(receivedTitle);
    }

    let receivedList = document.getElementById('pfReceivedAppsList');
    if (!receivedList) {
      receivedList = document.createElement('div');
      receivedList.id = 'pfReceivedAppsList';
      receivedList.className = 'pf-list';
      pane.appendChild(receivedList);
    }

    let receivedErr = document.getElementById('pfReceivedAppsErr');
    if (!receivedErr) {
      receivedErr = document.createElement('p');
      receivedErr.id = 'pfReceivedAppsErr';
      receivedErr.className = 'pf-err';
      receivedErr.hidden = true;
      pane.appendChild(receivedErr);
    }

    const newBtn = pane.querySelector('.pf-row .pf-btn');
    if (newBtn) newBtn.addEventListener('click', openCreateJobDialog);

    list.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-job-status]');
      if (!btn) return;
      btn.disabled = true;
      try {
        await jfApiRequest(`/api/jobs/my-jobs/${encodeURIComponent(btn.dataset.jobStatus)}/status/`, {
          method: 'PATCH',
          body: { status: btn.dataset.next },
          auth: true
        });
        await loadMyJobs();
        notify('وضعیت آگهی به‌روز شد', btn.dataset.next === 'active' ? 'آگهی فعال شد.' : 'آگهی بسته شد.');
      } catch (err) {
        btn.disabled = false;
        errEl.hidden = false;
        errEl.textContent = err.message;
      }
    });
    const receivedAppsContainer = document.getElementById('pfReceivedAppsList');
    if (receivedAppsContainer) {
      receivedAppsContainer.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-application-status]');
        if (!btn) return;

        btn.disabled = true;
        const next = btn.dataset.next;

        try {
          await jfApiRequest(
            `/api/jobs/applications/${encodeURIComponent(btn.dataset.applicationStatus)}/status/`,
            {
              method: 'PATCH',
              body: { status: next },
              auth: true
            }
          );

          await loadMyJobs();
          notify(
            '\u0648\u0636\u0639\u06cc\u062a \u062f\u0631\u062e\u0648\u0627\u0633\u062a \u0628\u0647\u200c\u0631\u0648\u0632 \u0634\u062f',
            next === 'accepted' ? '\u062f\u0631\u062e\u0648\u0627\u0633\u062a \u067e\u0630\u06cc\u0631\u0641\u062a\u0647 \u0634\u062f.'
              : next === 'rejected' ? '\u062f\u0631\u062e\u0648\u0627\u0633\u062a \u0631\u062f \u0634\u062f.'
              : '\u062f\u0631\u062e\u0648\u0627\u0633\u062a \u0628\u0631\u0631\u0633\u06cc\u200c\u0634\u062f\u0647 \u0639\u0644\u0627\u0645\u062a \u062e\u0648\u0631\u062f.'
          );
        } catch (err) {
          btn.disabled = false;
          const error = document.getElementById('pfReceivedAppsErr');
          if (error) {
            error.hidden = false;
            error.textContent = err.message;
          }
        }
      });
    }

    loadMyJobs();
  }

  function paintMyApplications(list) {
    const box = document.getElementById('pfSentList');
    if (!box) return;
    list.forEach((a) => {
      const id = a.job && typeof a.job === 'object' ? a.job.id : a.job;
      if (id) appliedIds.add(String(id));
    });
    if (!list.length) {
      box.innerHTML = '<p class="pf-note">هنوز درخواستی ارسال نکرده‌اید.</p>';
      return;
    }
    box.innerHTML = list.map((a) => {
      const job = a.job || {};
      const status = APP_STATUS[a.status] || a.status || '';
      const cancel = a.status === 'pending'
        ? `<button type="button" class="pf-btn ghost" data-cancel-app="${esc(a.id)}">لغو درخواست</button>`
        : '';
      return `
        <div class="pf-item">
          <div>
            <b>${esc(job.title || 'آگهی')}</b>
            <small>${esc(job.company || job.company_name || '')} · ارسال: ${esc(fmtDate(a.applied_at))}</small>
          </div>
          <div class="pf-row">
            <span class="pf-chip ${a.status === 'pending' ? 'wait' : ''}">${esc(status)}</span>
            ${cancel}
          </div>
        </div>`;
    }).join('');
    paintAppliedButtons();
  }

  async function loadMyApplications() {
    const errEl = document.getElementById('pfSentErr');
    if (errEl) errEl.hidden = true;
    const box = document.getElementById('pfSentList');
    if (box) box.innerHTML = '<p class="pf-note">در حال بارگذاری درخواست‌ها...</p>';
    try {
      const data = await jfApiRequest('/api/jobs/my-applications/?page_size=100', { auth: true });
      paintMyApplications(data.results || []);
    } catch (err) {
      if (err.kind === 'auth') return;
      if (box) box.innerHTML = '';
      if (errEl) { errEl.hidden = false; errEl.textContent = err.message; }
    }
  }

  function initSeekerSent() {
    const pane = document.getElementById('sent');
    if (!pane) return;
    pane.querySelectorAll('.pf-item, .pf-note').forEach((el) => el.remove());
    let list = document.getElementById('pfSentList');
    if (!list) {
      list = document.createElement('div');
      list.id = 'pfSentList';
      list.className = 'pf-list';
      pane.appendChild(list);
    }
    let errEl = document.getElementById('pfSentErr');
    if (!errEl) {
      errEl = document.createElement('p');
      errEl.id = 'pfSentErr';
      errEl.className = 'pf-err';
      errEl.hidden = true;
      pane.appendChild(errEl);
    }
    list.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-cancel-app]');
      if (!btn) return;
      if (!confirm('از لغو این درخواست مطمئن هستید؟')) return;
      btn.disabled = true;
      try {
        await jfApiRequest(`/api/jobs/my-applications/${encodeURIComponent(btn.dataset.cancelApp)}/cancel/`, {
          method: 'DELETE', auth: true
        });
        await loadMyApplications();
        notify('درخواست لغو شد', 'درخواست شما با موفقیت لغو شد.');
      } catch (err) {
        btn.disabled = false;
        errEl.hidden = false;
        errEl.textContent = err.message;
      }
    });
    loadMyApplications();
  }

  // ===== Seeker Resume Manager =====
  function initSeekerResumes() {
    const select = document.getElementById('mainResume');
    const downloadButton = document.getElementById('downloadMainResume');
    const editButton = document.getElementById('editMainResume');
    const message = document.getElementById('resumeManagerMessage');

    if (!select || !downloadButton || !editButton) return;

    let resumes = [];

    function showMessage(text) {
      if (message) message.textContent = text;
    }

    function selectedResume() {
      return resumes.find((resume) => String(resume.id) === select.value);
    }

    async function fetchResumeFile(resume, retry = true) {
      const detailResponse = await fetch(
        JF_API_BASE + '/api/resumes/' + encodeURIComponent(resume.id) + '/',
        {
          headers: {
            'Accept': 'application/json',
            ...(jfGetToken('access') ? {
              'Authorization': 'Bearer ' + jfGetToken('access')
            } : {})
          }
        }
      );

      if (detailResponse.status === 401 && retry && jfGetToken('refresh')) {
        await jfRefreshTokens();
        return fetchResumeFile(resume, false);
      }

      const detail = await jfParseResponse(detailResponse);
      if (!detailResponse.ok) {
        throw new Error(detail.detail || 'دریافت اطلاعات رزومه ناموفق بود.');
      }
      if (!detail.file) throw new Error('برای این رزومه فایل PDF ثبت نشده است.');

      const fileUrl = new URL(detail.file, JF_API_BASE).href;
      const fileResponse = await fetch(fileUrl, {
        headers: jfGetToken('access') ? {
          'Authorization': 'Bearer ' + jfGetToken('access')
        } : {}
      });

      if (!fileResponse.ok) throw new Error('دانلود فایل PDF ناموفق بود.');

      const blob = await fileResponse.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = (detail.title || 'resume') + '.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    }

    async function loadResumes() {
      select.innerHTML = '<option value="">در حال بارگذاری...</option>';
      try {
        const data = await jfApiRequest('/api/resumes/?page_size=100', { auth: true });
        resumes = data.results || [];

        select.innerHTML = '';
        if (!resumes.length) {
          select.innerHTML = '<option value="">هنوز رزومه‌ای ذخیره نکرده‌اید</option>';
          showMessage('برای شروع، از رزومه‌ساز یک رزومه بسازید و ذخیره کنید.');
          return;
        }

        resumes.forEach((resume) => {
          const option = document.createElement('option');
          option.value = resume.id;
          option.textContent = resume.title || 'رزومه بدون عنوان';
          select.appendChild(option);
        });

        const preferred = resumes.find((resume) => resume.is_default) || resumes[0];
        select.value = String(preferred.id);
        showMessage(resumes.length + ' رزومه ذخیره‌شده در حساب شما وجود دارد.');
      } catch (error) {
        select.innerHTML = '<option value="">خطا در دریافت رزومه‌ها</option>';
        showMessage(error.message || 'دریافت رزومه‌ها ناموفق بود.');
      }
    }

    downloadButton.addEventListener('click', async () => {
      const resume = selectedResume();
      if (!resume) {
        showMessage('ابتدا یک رزومه انتخاب کنید.');
        return;
      }
      downloadButton.disabled = true;
      try {
        await fetchResumeFile(resume);
      } catch (error) {
        showMessage(error.message || 'دانلود رزومه ناموفق بود.');
      } finally {
        downloadButton.disabled = false;
      }
    });

    editButton.addEventListener('click', () => {
      const resume = selectedResume();
      if (!resume) {
        showMessage('ابتدا یک رزومه انتخاب کنید.');
        return;
      }
      window.location.href = 'resume.html?resume=' + encodeURIComponent(resume.id);
    });

    loadResumes();
  }

  function init() {
    initJobsPage();
    initFeatured();
    initEmployerPanel();
    initSeekerSent();
    initSeekerResumes();
    document.addEventListener('jf:applications-changed', () => {
      loadApplied();
      if (document.getElementById('pfSentList')) loadMyApplications();
    });
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    esc, toFa, fmtSalary, employmentLabel, requireSeeker,
    load, loadApplied, showJobDetail, openApply, openApplyForCard, openCreateJobDialog
  };
})();
