const API_BASE = "http://localhost:5000/api";

document.addEventListener("DOMContentLoaded", () => {
    initMobileNav();
    initAuthNavbar();
    initActiveNavLinks();
    initRegisterForm();
    initLoginForm();
    initLogout();
    initNotesPage();
    initUploadForm();
    initProfilePage();
    initContactForm();
});


/* ---------------------------------------------------------
   1. MOBILE NAV TOGGLE
--------------------------------------------------------- */
function initMobileNav(){
    const navbar = document.querySelector(".navbar");
    if(!navbar) return;

    const navLinks = navbar.querySelector(".nav-links");
    if(!navLinks) return;

    if (!navbar.querySelector(".nav-toggle")) {
        const toggleBtn = document.createElement("button");
        toggleBtn.classList.add("nav-toggle");
        toggleBtn.setAttribute("aria-label", "Toggle navigation");
        toggleBtn.innerHTML = "&#9776;";

        navbar.insertBefore(toggleBtn, navLinks);

        toggleBtn.addEventListener("click", () => {
            navLinks.classList.toggle("active");
        });
    }
}


/* ---------------------------------------------------------
   2. HIGHLIGHT ACTIVE NAV LINK
--------------------------------------------------------- */
function initActiveNavLinks(){
    const currentPath = window.location.pathname.split("/").pop() || "index.html";
    const navLinks = document.querySelectorAll(".nav-links a");

    navLinks.forEach(link => {
        const href = link.getAttribute("href");
        if (href === currentPath || (currentPath === "" && href === "index.html")) {
            link.classList.add("active-link");
        } else {
            link.classList.remove("active-link");
        }
    });
}


/* ---------------------------------------------------------
   3. TOKEN / SESSION HELPERS
--------------------------------------------------------- */
function getToken(){
    return localStorage.getItem("semguide_token");
}

function setSession(token, user){
    localStorage.setItem("semguide_token", token);
    localStorage.setItem("semguide_user", JSON.stringify(user));
}

function getStoredUser(){
    const user = localStorage.getItem("semguide_user");
    return user ? JSON.parse(user) : null;
}

function clearSession(){
    localStorage.removeItem("semguide_token");
    localStorage.removeItem("semguide_user");
}

// Wrapper around fetch that attaches the auth token if present
async function apiFetch(endpoint, options = {}){
    const token = getToken();

    const headers = options.headers || {};
    if(token){
        headers["Authorization"] = `Bearer ${token}`;
    }

    options.headers = headers;

    const res = await fetch(`${API_BASE}${endpoint}`, options);
    const data = await res.json().catch(() => ({}));

    if(!res.ok){
        throw new Error(data.error || "Something went wrong.");
    }

    return data;
}


/* ---------------------------------------------------------
   4. REGISTER FORM
--------------------------------------------------------- */
function initRegisterForm(){
    const form = document.querySelector("#register-form");
    if(!form) return;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        clearFormErrors(form);

        const name = form.querySelector("#name").value.trim();
        const email = form.querySelector("#email").value.trim();
        const semester = form.querySelector("#semester").value;
        const password = form.querySelector("#password").value;
        const confirmPassword = form.querySelector("#confirm-password").value;

        let valid = true;

        if(name === ""){
            showFieldError(form, "#name", "Full name is required.");
            valid = false;
        }
        if(!isValidEmail(email)){
            showFieldError(form, "#email", "Enter a valid email address.");
            valid = false;
        }
        if(semester === ""){
            showFieldError(form, "#semester", "Please select your semester.");
            valid = false;
        }
        if(password.length < 6){
            showFieldError(form, "#password", "Password must be at least 6 characters.");
            valid = false;
        }
        if(password !== confirmPassword){
            showFieldError(form, "#confirm-password", "Passwords do not match.");
            valid = false;
        }

        if(!valid) return;

        const submitBtn = form.querySelector(".submit-btn");
        setLoading(submitBtn, true, "Creating account...");

        try{
            const data = await apiFetch("/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, email, semester, password, confirmPassword })
            });

            setSession(data.token, data.user);
            showFormSuccess(form, "Account created successfully! Redirecting...");

            setTimeout(() => {
                window.location.href = "index.html";
            }, 800);
        } catch(err){
            showFieldError(form, "#email", err.message);
            setLoading(submitBtn, false, "Register");
        }
    });
}


/* ---------------------------------------------------------
   5. LOGIN FORM
--------------------------------------------------------- */
function initLoginForm(){
    const form = document.querySelector("#login-form");
    if(!form) return;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        clearFormErrors(form);

        const email = form.querySelector("#email").value.trim();
        const password = form.querySelector("#password").value;

        let valid = true;

        if(!isValidEmail(email)){
            showFieldError(form, "#email", "Enter a valid email address.");
            valid = false;
        }
        if(password === ""){
            showFieldError(form, "#password", "Password is required.");
            valid = false;
        }

        if(!valid) return;

        const submitBtn = form.querySelector(".submit-btn");
        setLoading(submitBtn, true, "Logging in...");

        try{
            const data = await apiFetch("/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password })
            });

            setSession(data.token, data.user);
            showFormSuccess(form, "Login successful! Redirecting...");

            setTimeout(() => {
                window.location.href = "index.html";
            }, 600);
        } catch(err){
            showFieldError(form, "#password", err.message);
            setLoading(submitBtn, false, "Login");
        }
    });
}


/* ---------------------------------------------------------
   6. AUTH-AWARE NAVBAR
--------------------------------------------------------- */
function initAuthNavbar(){
    const authButtons = document.querySelector(".auth-buttons");
    if(!authButtons) return;

    const user = getStoredUser();
    const token = getToken();

    if(user && token){
        const firstName = user.name ? user.name.split(" ")[0] : "Profile";
        authButtons.innerHTML = `
            <a href="profile.html" class="login-btn profile-nav-btn">👤 ${escapeHtml(firstName)}</a>
            <a href="#" class="register-btn" id="logout-btn">Logout</a>
        `;
    }
}


/* ---------------------------------------------------------
   7. LOGOUT
--------------------------------------------------------- */
function initLogout(){
    document.addEventListener("click", (e) => {
        if(e.target && e.target.id === "logout-btn"){
            e.preventDefault();
            clearSession();
            showToast("Logged out successfully");
            setTimeout(() => {
                window.location.href = "index.html";
            }, 400);
        }
    });
}


/* ---------------------------------------------------------
   8. NOTES PAGE (search, filter, list, view, download, rate, bookmark)
--------------------------------------------------------- */
function initNotesPage(){
    const notesSection = document.querySelector(".notes");
    if(!notesSection) return;

    if(!document.title.includes("Notes")) return;

    const searchInput = document.querySelector(".search-box input");
    const searchBtn = document.querySelector(".search-box button");
    const semesterFilter = document.querySelector("#semester-filter");
    const subjectFilter = document.querySelector("#subject-filter");

    // Read URL query params on load (e.g. notes.html?sem=3)
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has("sem") && semesterFilter) {
        semesterFilter.value = urlParams.get("sem");
    }
    if (urlParams.has("search") && searchInput) {
        searchInput.value = urlParams.get("search");
    }

    async function loadNotes(){
        notesSection.innerHTML = `<div class="loading-state"><div class="spinner"></div><p>Loading notes...</p></div>`;

        const params = new URLSearchParams();
        if(searchInput && searchInput.value.trim() !== ""){
            params.set("search", searchInput.value.trim());
        }
        if(semesterFilter && semesterFilter.value !== ""){
            params.set("semester", semesterFilter.value);
        }
        if(subjectFilter && subjectFilter.value !== ""){
            params.set("subject", subjectFilter.value);
        }

        try{
            const data = await apiFetch(`/notes?${params.toString()}`);
            renderNotes(data.notes);
        } catch(err){
            notesSection.innerHTML = `<p class="no-results">Failed to load notes: ${escapeHtml(err.message)}</p>`;
        }
    }

    function renderNotes(notes){
        notesSection.innerHTML = "";

        if(!notes || notes.length === 0){
            notesSection.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📚</div>
                    <h3>No Notes Found</h3>
                    <p>Try refining your search query or clear semester filters.</p>
                </div>
            `;
            return;
        }

        notes.forEach(note => {
            const card = document.createElement("div");
            card.classList.add("note-card");

            const ext = getFileExtBadge(note.original_filename);
            const avgRating = note.avg_rating > 0 ? note.avg_rating : 'New';
            const countText = note.ratings_count > 0 ? `(${note.ratings_count})` : '';
            const isBookmarked = note.is_bookmarked === 1;

            card.innerHTML = `
                <div class="card-header">
                    <span class="file-badge ${ext.toLowerCase()}">${ext.toUpperCase()}</span>
                    <button class="rating-badge-btn" data-id="${note.id}" data-title="${escapeHtml(note.title)}" title="Click to view reviews or rate">
                        ★ ${avgRating} ${countText}
                    </button>
                    <span class="sem-badge">Sem ${note.semester}</span>
                </div>
                <h3>${escapeHtml(note.title)}</h3>
                <p class="note-subject">📖 ${escapeHtml(note.subject)}</p>
                ${note.description ? `<p class="note-desc">${escapeHtml(note.description)}</p>` : ''}
                <div class="note-meta">
                    <span>👤 ${escapeHtml(note.uploaded_by_name)}</span>
                    <span>📥 ${note.downloads} downloads</span>
                </div>
                <div class="card-actions">
                    <button class="view-btn" data-id="${note.id}">👁️ View</button>
                    <button class="download-btn" data-id="${note.id}">⬇️ Download</button>
                    <button class="bookmark-btn ${isBookmarked ? 'bookmarked' : ''}" data-id="${note.id}">${isBookmarked ? '📌 Saved' : '🔖 Save'}</button>
                    <button class="rate-btn" data-id="${note.id}" data-title="${escapeHtml(note.title)}">⭐ Rate</button>
                </div>
            `;

            notesSection.appendChild(card);
        });
    }

    notesSection.addEventListener("click", async (e) => {
        const btn = e.target.closest("button");
        if(!btn) return;
        const id = btn.dataset.id;
        if(!id) return;

        if(btn.classList.contains("view-btn")){
            window.open(`${API_BASE}/notes/${id}/view`, "_blank");
        }

        if(btn.classList.contains("download-btn")){
            window.location.href = `${API_BASE}/notes/${id}/download`;
        }

        if(btn.classList.contains("bookmark-btn")){
            toggleBookmark(id, btn);
        }

        if(btn.classList.contains("rate-btn") || btn.classList.contains("rating-badge-btn")){
            const noteTitle = btn.dataset.title || "Note Reviews";
            openReviewModal(id, noteTitle, loadNotes);
        }
    });

    if(searchInput){
        let debounceTimer;
        searchInput.addEventListener("input", () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(loadNotes, 400);
        });
    }

    if(searchBtn){
        searchBtn.addEventListener("click", (e) => {
            e.preventDefault();
            loadNotes();
        });
    }

    if(semesterFilter) semesterFilter.addEventListener("change", loadNotes);
    if(subjectFilter) subjectFilter.addEventListener("change", loadNotes);

    loadNotes();
}


/* ---------------------------------------------------------
   9. UPLOAD FORM
--------------------------------------------------------- */
function initUploadForm(){
    const form = document.querySelector(".upload-form");
    if(!form) return;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        clearFormErrors(form);

        if(!getToken()){
            showFormSuccess(form, "Please log in to upload notes.");
            setTimeout(() => {
                window.location.href = "login.html";
            }, 1000);
            return;
        }

        const title = form.querySelector("#title").value.trim();
        const subject = form.querySelector("#subject").value.trim();
        const semester = form.querySelector("#semester").value;
        const description = form.querySelector("#description").value.trim();
        const fileInput = form.querySelector("#file");

        let valid = true;

        if(title === ""){
            showFieldError(form, "#title", "Title is required.");
            valid = false;
        }
        if(subject === ""){
            showFieldError(form, "#subject", "Subject is required.");
            valid = false;
        }
        if(semester === ""){
            showFieldError(form, "#semester", "Please select a semester.");
            valid = false;
        }
        if(!fileInput.files || fileInput.files.length === 0){
            showFieldError(form, "#file", "Please choose a file to upload.");
            valid = false;
        }

        if(!valid) return;

        const submitBtn = form.querySelector(".submit-btn");
        setLoading(submitBtn, true, "Uploading file...");

        const formData = new FormData();
        formData.append("title", title);
        formData.append("subject", subject);
        formData.append("semester", semester);
        formData.append("description", description);
        formData.append("file", fileInput.files[0]);

        try{
            await apiFetch("/notes", {
                method: "POST",
                body: formData
            });

            showFormSuccess(form, "🎉 Notes uploaded successfully!");
            form.reset();
            setLoading(submitBtn, false, "Upload");
            setTimeout(() => {
                window.location.href = "notes.html";
            }, 1200);
        } catch(err){
            showFieldError(form, "#file", err.message);
            setLoading(submitBtn, false, "Upload");
        }
    });
}


/* ---------------------------------------------------------
   10. PROFILE PAGE & SAVED NOTES TAB
--------------------------------------------------------- */
function initProfilePage(){
    const profileHeader = document.querySelector(".profile-header");
    if(!profileHeader) return;

    if(!getToken()){
        window.location.href = "login.html";
        return;
    }

    let activeTab = "my-notes";

    loadProfile();
    loadMyNotes();
    initProfileTabs();

    async function loadProfile(){
        try{
            const data = await apiFetch("/profile");
            const { user, stats } = data;

            const initials = user.name
                .split(" ")
                .map(part => part[0])
                .join("")
                .toUpperCase()
                .slice(0, 2);

            const avatarEl = document.querySelector(".profile-avatar");
            if(avatarEl) avatarEl.textContent = initials;

            const nameEl = document.querySelector(".profile-info h1");
            if(nameEl) nameEl.textContent = user.name;

            const emailEl = document.querySelector(".profile-info p:nth-of-type(1)");
            if(emailEl) emailEl.textContent = user.email;

            const semEl = document.querySelector(".profile-info p:nth-of-type(2)");
            if(semEl) semEl.textContent = `Semester ${user.semester}`;

            const statCards = document.querySelectorAll(".stat-card h2");
            if(statCards[0]) statCards[0].textContent = stats.notesUploaded;
            if(statCards[1]) statCards[1].textContent = stats.totalDownloads;
            if(statCards[2]) statCards[2].textContent = stats.notesBookmarked ?? 0;
        } catch(err){
            if(err.message.toLowerCase().includes("token") || err.message.toLowerCase().includes("expired")){
                clearSession();
                window.location.href = "login.html";
            }
        }
    }

    function initProfileTabs(){
        const tabBtns = document.querySelectorAll(".profile-tabs .tab-btn");
        tabBtns.forEach(btn => {
            btn.addEventListener("click", () => {
                tabBtns.forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                activeTab = btn.dataset.tab;

                if (activeTab === "my-notes") {
                    loadMyNotes();
                } else if (activeTab === "saved-notes") {
                    loadSavedNotes();
                }
            });
        });
    }

    async function loadMyNotes(){
        const notesSection = document.querySelector(".notes");
        if(!notesSection) return;

        notesSection.innerHTML = `<div class="loading-state"><div class="spinner"></div><p>Loading your notes...</p></div>`;

        try{
            const data = await apiFetch("/notes/mine");
            renderMyNotes(data.notes);
        } catch(err){
            notesSection.innerHTML = `<p class="no-results">Failed to load notes: ${escapeHtml(err.message)}</p>`;
        }

        function renderMyNotes(notes){
            notesSection.innerHTML = "";

            if(!notes || notes.length === 0){
                notesSection.innerHTML = `
                    <div class="empty-state">
                        <p>You haven't uploaded any notes yet.</p>
                        <a href="upload.html" class="upload-btn-inline">Upload Your First Note</a>
                    </div>
                `;
                return;
            }

            notes.forEach(note => {
                const card = document.createElement("div");
                card.classList.add("note-card");

                const ext = getFileExtBadge(note.original_filename);
                const avgRating = note.avg_rating > 0 ? note.avg_rating : 'New';
                const countText = note.ratings_count > 0 ? `(${note.ratings_count})` : '';

                card.innerHTML = `
                    <div class="card-header">
                        <span class="file-badge ${ext.toLowerCase()}">${ext.toUpperCase()}</span>
                        <button class="rating-badge-btn" data-id="${note.id}" data-title="${escapeHtml(note.title)}" title="Click to view reviews or rate">
                            ★ ${avgRating} ${countText}
                        </button>
                        <span class="sem-badge">Sem ${note.semester}</span>
                    </div>
                    <h3>${escapeHtml(note.title)}</h3>
                    <p class="note-subject">📖 ${escapeHtml(note.subject)}</p>
                    <p class="note-meta">📥 ${note.downloads} downloads</p>
                    <div class="card-actions">
                        <button class="view-btn" data-id="${note.id}">👁️ View</button>
                        <button class="download-btn" data-id="${note.id}">⬇️ Download</button>
                        <button class="rate-btn" data-id="${note.id}" data-title="${escapeHtml(note.title)}">⭐ Reviews</button>
                        <button class="delete-btn" data-id="${note.id}">🗑️ Delete</button>
                    </div>
                `;

                notesSection.appendChild(card);
            });
        }

        notesSection.onclick = async (e) => {
            const btn = e.target.closest("button");
            if(!btn) return;
            const id = btn.dataset.id;
            if(!id) return;

            if(btn.classList.contains("view-btn")){
                window.open(`${API_BASE}/notes/${id}/view`, "_blank");
            }

            if(btn.classList.contains("download-btn")){
                window.location.href = `${API_BASE}/notes/${id}/download`;
            }

            if(btn.classList.contains("rate-btn") || btn.classList.contains("rating-badge-btn")){
                const noteTitle = btn.dataset.title || "Note Reviews";
                openReviewModal(id, noteTitle, loadMyNotes);
            }

            if(btn.classList.contains("delete-btn")){
                if(!confirm("Are you sure you want to delete this note? This action cannot be undone.")) return;

                try{
                    await apiFetch(`/notes/${id}`, { method: "DELETE" });
                    showToast("Note deleted successfully");
                    btn.closest(".note-card").remove();
                    loadProfile();
                } catch(err){
                    showToast(err.message, "error");
                }
            }
        };
    }

    async function loadSavedNotes(){
        const notesSection = document.querySelector(".notes");
        if(!notesSection) return;

        notesSection.innerHTML = `<div class="loading-state"><div class="spinner"></div><p>Loading saved notes...</p></div>`;

        try{
            const data = await apiFetch("/notes/saved");
            renderSavedNotes(data.notes);
        } catch(err){
            notesSection.innerHTML = `<p class="no-results">Failed to load saved notes: ${escapeHtml(err.message)}</p>`;
        }

        function renderSavedNotes(notes){
            notesSection.innerHTML = "";

            if(!notes || notes.length === 0){
                notesSection.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-icon">📌</div>
                        <h3>No Saved Notes Yet</h3>
                        <p>Click "Save" on any note to add it to your pre-exam revision collection.</p>
                    </div>
                `;
                return;
            }

            notes.forEach(note => {
                const card = document.createElement("div");
                card.classList.add("note-card");

                const ext = getFileExtBadge(note.original_filename);
                const avgRating = note.avg_rating > 0 ? note.avg_rating : 'New';
                const countText = note.ratings_count > 0 ? `(${note.ratings_count})` : '';

                card.innerHTML = `
                    <div class="card-header">
                        <span class="file-badge ${ext.toLowerCase()}">${ext.toUpperCase()}</span>
                        <button class="rating-badge-btn" data-id="${note.id}" data-title="${escapeHtml(note.title)}" title="Click to view reviews or rate">
                            ★ ${avgRating} ${countText}
                        </button>
                        <span class="sem-badge">Sem ${note.semester}</span>
                    </div>
                    <h3>${escapeHtml(note.title)}</h3>
                    <p class="note-subject">📖 ${escapeHtml(note.subject)}</p>
                    ${note.description ? `<p class="note-desc">${escapeHtml(note.description)}</p>` : ''}
                    <div class="note-meta">
                        <span>👤 ${escapeHtml(note.uploaded_by_name)}</span>
                        <span>📥 ${note.downloads} downloads</span>
                    </div>
                    <div class="card-actions">
                        <button class="view-btn" data-id="${note.id}">👁️ View</button>
                        <button class="download-btn" data-id="${note.id}">⬇️ Download</button>
                        <button class="bookmark-btn bookmarked" data-id="${note.id}">📌 Saved</button>
                        <button class="rate-btn" data-id="${note.id}" data-title="${escapeHtml(note.title)}">⭐ Rate</button>
                    </div>
                `;

                notesSection.appendChild(card);
            });
        }

        notesSection.onclick = async (e) => {
            const btn = e.target.closest("button");
            if(!btn) return;
            const id = btn.dataset.id;
            if(!id) return;

            if(btn.classList.contains("view-btn")){
                window.open(`${API_BASE}/notes/${id}/view`, "_blank");
            }

            if(btn.classList.contains("download-btn")){
                window.location.href = `${API_BASE}/notes/${id}/download`;
            }

            if(btn.classList.contains("bookmark-btn")){
                await toggleBookmark(id, btn);
                loadSavedNotes();
                loadProfile();
            }

            if(btn.classList.contains("rate-btn") || btn.classList.contains("rating-badge-btn")){
                const noteTitle = btn.dataset.title || "Note Reviews";
                openReviewModal(id, noteTitle, loadSavedNotes);
            }
        };
    }
}


/* ---------------------------------------------------------
   11. BOOKMARK TOGGLE HELPER
--------------------------------------------------------- */
async function toggleBookmark(noteId, buttonEl){
    if(!getToken()){
        showToast("Please log in to save notes to your profile", "error");
        return;
    }

    try {
        const data = await apiFetch(`/notes/${noteId}/bookmark`, { method: "POST" });
        showToast(data.message);

        if(data.bookmarked){
            buttonEl.classList.add("bookmarked");
            buttonEl.textContent = "📌 Saved";
        } else {
            buttonEl.classList.remove("bookmarked");
            buttonEl.textContent = "🔖 Save";
        }
    } catch(err){
        showToast(err.message, "error");
    }
}


/* ---------------------------------------------------------
   12. CONTACT FORM
--------------------------------------------------------- */
function initContactForm(){
    const form = document.querySelector("#contact-form");
    if(!form) return;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        clearFormErrors(form);

        const name = form.querySelector("#contact-name").value.trim();
        const email = form.querySelector("#contact-email").value.trim();
        const message = form.querySelector("#contact-message").value.trim();

        let valid = true;
        if(name === ""){
            showFieldError(form, "#contact-name", "Name is required.");
            valid = false;
        }
        if(!isValidEmail(email)){
            showFieldError(form, "#contact-email", "Enter a valid email address.");
            valid = false;
        }
        if(message === ""){
            showFieldError(form, "#contact-message", "Message cannot be empty.");
            valid = false;
        }

        if(!valid) return;

        const submitBtn = form.querySelector(".submit-btn");
        setLoading(submitBtn, true, "Sending message...");

        try{
            const res = await apiFetch("/contact", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, email, message })
            });

            showFormSuccess(form, res.message || "Thank you! Your message has been sent.");
            form.reset();
            setLoading(submitBtn, false, "Send Message");
        } catch(err){
            showFieldError(form, "#contact-message", err.message);
            setLoading(submitBtn, false, "Send Message");
        }
    });
}


/* ---------------------------------------------------------
   13. INTERACTIVE RATING & REVIEW MODAL
--------------------------------------------------------- */
async function openReviewModal(noteId, noteTitle, onCompleteCallback){
    let modalBackdrop = document.querySelector(".review-modal-backdrop");
    if (!modalBackdrop) {
        modalBackdrop = document.createElement("div");
        modalBackdrop.className = "review-modal-backdrop";
        document.body.appendChild(modalBackdrop);
    }

    modalBackdrop.innerHTML = `
        <div class="review-modal">
            <div class="review-modal-header">
                <h3>⭐ Reviews & Ratings</h3>
                <button class="close-modal-btn">&times;</button>
            </div>
            <p class="modal-note-title">For: <strong>${escapeHtml(noteTitle)}</strong></p>

            <div class="modal-loading"><div class="spinner"></div><p>Loading reviews...</p></div>

            <div class="review-modal-body" style="display:none;">
                <div class="overall-rating-card">
                    <h2 class="avg-score">-</h2>
                    <div class="overall-stars">★ ★ ★ ★ ★</div>
                    <p class="total-reviews-text">0 reviews</p>
                </div>

                <form class="rate-form">
                    <h4>Write Your Review</h4>
                    <label>Select Rating:</label>
                    <div class="star-picker">
                        <span data-star="1">★</span>
                        <span data-star="2">★</span>
                        <span data-star="3">★</span>
                        <span data-star="4">★</span>
                        <span data-star="5">★</span>
                    </div>
                    <input type="hidden" class="selected-rating-val" value="0">
                    <textarea class="review-comment-input" rows="3" placeholder="Share how helpful these study notes were... (optional)"></textarea>
                    <button type="submit" class="submit-rating-btn" disabled>Submit Rating</button>
                </form>

                <div class="reviews-list-container">
                    <h4>Student Feedback</h4>
                    <div class="reviews-list"></div>
                </div>
            </div>
        </div>
    `;

    modalBackdrop.classList.add("active");

    const closeBtn = modalBackdrop.querySelector(".close-modal-btn");
    closeBtn.addEventListener("click", () => {
        modalBackdrop.classList.remove("active");
        if(typeof onCompleteCallback === "function") onCompleteCallback();
    });

    modalBackdrop.addEventListener("click", (e) => {
        if(e.target === modalBackdrop){
            modalBackdrop.classList.remove("active");
            if(typeof onCompleteCallback === "function") onCompleteCallback();
        }
    });

    const modalBody = modalBackdrop.querySelector(".review-modal-body");
    const modalLoading = modalBackdrop.querySelector(".modal-loading");

    let selectedRating = 0;

    try {
        const data = await apiFetch(`/notes/${noteId}/ratings`);
        modalLoading.style.display = "none";
        modalBody.style.display = "block";

        const { stats, myRating, reviews } = data;

        // Render Overall Stats
        const avgScoreEl = modalBackdrop.querySelector(".avg-score");
        const totalTextEl = modalBackdrop.querySelector(".total-reviews-text");
        avgScoreEl.textContent = stats.avgRating > 0 ? stats.avgRating : "N/A";
        totalTextEl.textContent = `${stats.totalRatings} student review${stats.totalRatings === 1 ? '' : 's'}`;

        // Setup Star Picker
        const starSpans = modalBackdrop.querySelectorAll(".star-picker span");
        const submitBtn = modalBackdrop.querySelector(".submit-rating-btn");
        const commentInput = modalBackdrop.querySelector(".review-comment-input");
        const hiddenRatingVal = modalBackdrop.querySelector(".selected-rating-val");

        if(myRating){
            selectedRating = myRating.rating;
            hiddenRatingVal.value = selectedRating;
            if(myRating.comment) commentInput.value = myRating.comment;
            submitBtn.textContent = "Update Rating";
            submitBtn.disabled = false;
            highlightStars(starSpans, selectedRating);
        }

        starSpans.forEach(starEl => {
            starEl.addEventListener("mouseenter", () => {
                const val = parseInt(starEl.dataset.star, 10);
                highlightStars(starSpans, val);
            });

            starEl.addEventListener("mouseleave", () => {
                highlightStars(starSpans, selectedRating);
            });

            starEl.addEventListener("click", () => {
                selectedRating = parseInt(starEl.dataset.star, 10);
                hiddenRatingVal.value = selectedRating;
                submitBtn.disabled = false;
                highlightStars(starSpans, selectedRating);
            });
        });

        // Submit Rating Handler
        const rateForm = modalBackdrop.querySelector(".rate-form");
        rateForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            if(!getToken()){
                showToast("Please log in to rate notes", "error");
                return;
            }
            if(selectedRating < 1 || selectedRating > 5){
                showToast("Please select a star rating from 1 to 5", "error");
                return;
            }

            setLoading(submitBtn, true, "Saving...");
            try {
                const res = await apiFetch(`/notes/${noteId}/rate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        rating: selectedRating,
                        comment: commentInput.value.trim()
                    })
                });

                showToast(res.message || "Rating saved!");
                setLoading(submitBtn, false, "Update Rating");
                openReviewModal(noteId, noteTitle, onCompleteCallback); // Refresh modal content
            } catch(err){
                showToast(err.message, "error");
                setLoading(submitBtn, false, "Submit Rating");
            }
        });

        // Render Student Reviews List
        const reviewsList = modalBackdrop.querySelector(".reviews-list");
        reviewsList.innerHTML = "";

        if(!reviews || reviews.length === 0){
            reviewsList.innerHTML = `<p class="no-reviews">No reviews yet. Be the first student to review this note!</p>`;
        } else {
            reviews.forEach(rev => {
                const item = document.createElement("div");
                item.className = "review-item";
                const dateStr = new Date(rev.created_at).toLocaleDateString();

                item.innerHTML = `
                    <div class="review-item-header">
                        <span class="reviewer-name">👤 ${escapeHtml(rev.reviewer_name)}</span>
                        <span class="review-stars">${'★'.repeat(rev.rating)}${'☆'.repeat(5 - rev.rating)}</span>
                    </div>
                    ${rev.comment ? `<p class="review-item-comment">${escapeHtml(rev.comment)}</p>` : ''}
                    <span class="review-date">${dateStr}</span>
                `;
                reviewsList.appendChild(item);
            });
        }

    } catch(err){
        modalLoading.innerHTML = `<p class="no-results">Failed to load reviews: ${escapeHtml(err.message)}</p>`;
    }
}

function highlightStars(spans, count){
    spans.forEach(span => {
        const val = parseInt(span.dataset.star, 10);
        if(val <= count){
            span.classList.add("filled");
        } else {
            span.classList.remove("filled");
        }
    });
}


/* ---------------------------------------------------------
   14. HELPERS & UTILITIES
--------------------------------------------------------- */
function getFileExtBadge(filename){
    if(!filename) return "file";
    const ext = filename.split('.').pop().toLowerCase();
    if (ext === "pdf") return "pdf";
    if (ext === "doc" || ext === "docx") return "doc";
    if (ext === "ppt" || ext === "pptx") return "ppt";
    return ext;
}

function isValidEmail(email){
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function escapeHtml(str){
    const div = document.createElement("div");
    div.textContent = str ?? "";
    return div.innerHTML;
}

function setLoading(button, isLoading, label){
    if(!button) return;
    button.disabled = isLoading;
    button.textContent = label;
}

function showFieldError(form, selector, message){
    const field = form.querySelector(selector);
    if(!field) return;

    field.classList.add("input-error");

    let errorEl = field.parentElement.querySelector(".error-message");
    if(!errorEl){
        errorEl = document.createElement("span");
        errorEl.classList.add("error-message");
        field.insertAdjacentElement("afterend", errorEl);
    }
    errorEl.textContent = message;
}

function clearFormErrors(form){
    form.querySelectorAll(".input-error").forEach(el => el.classList.remove("input-error"));
    form.querySelectorAll(".error-message").forEach(el => el.remove());
    const successEl = form.querySelector(".form-success");
    if(successEl) successEl.remove();
}

function showFormSuccess(form, message){
    let successEl = form.querySelector(".form-success");
    if(!successEl){
        successEl = document.createElement("p");
        successEl.classList.add("form-success");
        form.appendChild(successEl);
    }
    successEl.textContent = message;
}

function showToast(message, type = "success"){
    let toast = document.querySelector(".toast-notification");
    if(!toast){
        toast = document.createElement("div");
        toast.classList.add("toast-notification");
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.className = `toast-notification toast-${type} show`;

    setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}