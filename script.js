// ===== اسلایدر دسته‌بندی‌ها =====

const categories = document.querySelector(".categories");
const next = document.querySelector(".next");
const prev = document.querySelector(".prev");

if (categories && next && prev) {

    function updateArrows() {
        const maxScroll = categories.scrollWidth - categories.clientWidth;
        const position = Math.abs(categories.scrollLeft);

        prev.classList.toggle("is-hidden", position <= 1);
        next.classList.toggle("is-hidden", position >= maxScroll - 1);
    }

    next.addEventListener("click", function () {
        categories.scrollBy({
            left: -240,
            behavior: "smooth"
        });
    });

    prev.addEventListener("click", function () {
        categories.scrollBy({
            left: 240,
            behavior: "smooth"
        });
    });

    categories.addEventListener("scroll", updateArrows);
    window.addEventListener("resize", updateArrows);

    updateArrows();
}


// اطلاعات نمونه فرصت‌های شغلی

const jobs = [
    {
        title: "کارآموز فرانت‌اند",
        company: "شرکت فناوری نوین",
        category: "programming",
        city: "tehran",
        type: "internship"
    },
    {
        title: "طراح رابط کاربری UI/UX",
        company: "استودیو خلاق",
        category: "design",
        city: "qazvin",
        type: "freelance"
    },
    {
        title: "برنامه‌نویس JavaScript",
        company: "توسعه‌گران وب",
        category: "programming",
        city: "karaj",
        type: "fulltime"
    },
    {
        title: "کارشناس بازاریابی",
        company: "گروه بازرگانی آریا",
        category: "marketing",
        city: "isfahan",
        type: "parttime"
    },
    {
        title: "طراح گرافیک",
        company: "آژانس تبلیغاتی",
        category: "design",
        city: "remote",
        type: "freelance"
    }
];


// دریافت عناصر فرم

const searchForm = document.getElementById("jobSearchForm");
const keywordInput = document.getElementById("jobKeyword");
const categorySelect = document.getElementById("jobCategory");
const citySelect = document.getElementById("jobCity");
const typeSelect = document.getElementById("jobType");
const resultsContainer = document.getElementById("searchResults");


// جستجوی فرصت‌ها

if (searchForm && resultsContainer) {

    searchForm.addEventListener("submit", function (event) {

        event.preventDefault();

        const keyword = keywordInput.value.trim().toLowerCase();
        const selectedCategory = categorySelect.value;
        const selectedCity = citySelect.value;
        const selectedType = typeSelect.value;

        const filteredJobs = jobs.filter(function (job) {

            const matchesKeyword =
                job.title.toLowerCase().includes(keyword) ||
                job.company.toLowerCase().includes(keyword);

            const matchesCategory =
                selectedCategory === "all" ||
                job.category === selectedCategory;

            const matchesCity =
                selectedCity === "all" ||
                job.city === selectedCity;

            const matchesType =
                selectedType === "all" ||
                job.type === selectedType;

            return matchesKeyword &&
                matchesCategory &&
                matchesCity &&
                matchesType;

        });


        // نمایش نتایج

        resultsContainer.innerHTML = "";

        if (filteredJobs.length === 0) {

            resultsContainer.innerHTML = `
                <p class="no-results">
                    فرصتی با این مشخصات پیدا نشد.
                </p>
            `;

            return;
        }


        filteredJobs.forEach(function (job) {

            const jobCard = document.createElement("div");

            jobCard.classList.add("job-card");

            jobCard.innerHTML = `
                <h3>${job.title}</h3>
                <p>${job.company}</p>
                <p>${job.city}</p>
                <p>${job.type}</p>
            `;

            resultsContainer.appendChild(jobCard);

        });

    });

}

/* ===== لیست‌های کشویی قشنگ برای فرم جستجو ===== */
document.querySelectorAll('.job-search select').forEach((select) => {
    const wrap = document.createElement('div');
    wrap.className = 'cselect';
    wrap.dataset.for = select.id;

    const trigger = document.createElement('div');
    trigger.className = 'cselect-btn';
    trigger.tabIndex = 0;
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-expanded', 'false');

    const list = document.createElement('ul');
    list.className = 'cselect-list';
    list.setAttribute('role', 'listbox');
    list.hidden = true;

    let active = select.selectedIndex;

    const items = [...select.options].map((opt, i) => {
        const li = document.createElement('li');
        li.className = 'cselect-item';
        li.setAttribute('role', 'option');
        li.textContent = opt.textContent;
        li.addEventListener('click', () => choose(i));
        list.appendChild(li);
        return li;
    });

    const sync = () => {
        trigger.textContent = select.options[select.selectedIndex].textContent;
        trigger.classList.toggle('is-placeholder', select.value === 'all');
        items.forEach((li, i) => li.classList.toggle('is-selected', i === select.selectedIndex));
    };

    const setActive = (i) => {
        active = Math.max(0, Math.min(items.length - 1, i));
        items.forEach((li, idx) => li.classList.toggle('is-active', idx === active));
        items[active].scrollIntoView({ block: 'nearest' });
    };

    const open = () => {
        wrap.classList.add('is-open');
        list.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        setActive(select.selectedIndex);
    };

    const close = () => {
        wrap.classList.remove('is-open');
        list.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
    };

    function choose(i) {
        select.selectedIndex = i;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        sync();
        close();
        trigger.focus();
    }

    trigger.addEventListener('click', () => (wrap.classList.contains('is-open') ? close() : open()));

    trigger.addEventListener('keydown', (e) => {
        const isOpen = wrap.classList.contains('is-open');

        if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
            e.preventDefault();
            if (!isOpen) return open();
            if (e.key === 'ArrowDown') setActive(active + 1);
            else if (e.key === 'ArrowUp') setActive(active - 1);
            else choose(active);
        } else if (e.key === 'Escape') {
            close();
        }
    });

    document.addEventListener('click', (e) => {
        if (!wrap.contains(e.target)) close();
    });

    trigger.addEventListener('blur', () => {
        // با Tab از روی فیلد رد شدیم: لیست باز نماند
        setTimeout(() => { if (!wrap.contains(document.activeElement)) close(); }, 0);
    });

    select.parentNode.insertBefore(wrap, select);
    wrap.append(select, trigger, list);
    select.classList.add('cs-native');
    sync();
});