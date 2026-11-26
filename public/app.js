const bookGrid = document.querySelector("#book-grid");
const searchInput = document.querySelector("#book-search");
const sortSelect = document.querySelector("#book-sort");
const statusMessage = document.querySelector("#store-status");
const collectionCount = document.querySelector("#collection-count");
const accountDialog = document.querySelector("#account-dialog");
const bagDialog = document.querySelector("#bag-dialog");
const bookDialog = document.querySelector("#book-dialog");
const bookDetailContent = document.querySelector("#book-detail-content");
const accountForm = document.querySelector("#account-form");
const accountMessage = document.querySelector("#account-message");
const accountModeButton = document.querySelector("#account-mode");
const accountTitle = document.querySelector("#account-title");
const accountSubtitle = document.querySelector("#account-subtitle");
const accountSubmit = document.querySelector("#account-submit");
const nameField = document.querySelector("#name-field");
const usernameField = document.querySelector("#username-field");
const emailField = document.querySelector("#email-field");
const accountToggle = document.querySelector("#account-toggle");
const bagItems = document.querySelector("#bag-items");
const bagCount = document.querySelector("#bag-count");
const bagSubtotal = document.querySelector("#bag-subtotal");

let books = [];
let booksLoaded = false;
let registerMode = false;
let currentUser = null;
let cart = loadCart();

function loadCart() {
    try {
        const saved = JSON.parse(localStorage.getItem("bookstore-cart") || "[]");
        return Array.isArray(saved)
            ? saved.filter((item) => item && typeof item.id === "string" && Number.isInteger(item.quantity) && item.quantity > 0)
            : [];
    } catch (_error) {
        statusMessage.textContent = "Your saved bag could not be loaded in this browser.";
        return [];
    }
}

function saveCart() {
    try {
        localStorage.setItem("bookstore-cart", JSON.stringify(cart));
    } catch (_error) {
        renderCart();
        return false;
    }
    renderCart();
    return true;
}

function formatPrice(price) {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(price);
}

function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function renderBooks() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    const visibleBooks = books
        .filter((book) => `${book.title} ${book.author}`.toLocaleLowerCase().includes(query))
        .sort((a, b) => {
            if (sortSelect.value === "title") return a.title.localeCompare(b.title);
            if (sortSelect.value === "price_asc") return a.price - b.price;
            if (sortSelect.value === "price_desc") return b.price - a.price;
            return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        });

    collectionCount.textContent = `${visibleBooks.length} ${visibleBooks.length === 1 ? "book" : "books"}`;
    bookGrid.replaceChildren();
    if (visibleBooks.length === 0) {
        bookGrid.append(makeElement("p", "empty-state", books.length ? "No books match your search. Try another title or author." : "No books are available yet."));
        return;
    }

    visibleBooks.forEach((book) => {
        const card = makeElement("article", "book-card");
        const coverWrap = makeElement("button", "cover-wrap");
        coverWrap.type = "button";
        coverWrap.setAttribute("aria-label", `Show ${book.title} book details`);
        coverWrap.addEventListener("click", () => showBookDetails(book));
        const stock = makeElement("span", "stock-badge", book.stock > 0 ? `${book.stock} in stock` : "Out of stock");
        coverWrap.append(stock);
        if (book.cover) {
            const image = makeElement("img", "book-cover");
            image.src = book.cover;
            image.alt = `Cover of ${book.title}`;
            image.loading = "lazy";
            image.referrerPolicy = "no-referrer";
            image.addEventListener("error", () => {
                const placeholder = makeCoverPlaceholder(book);
                image.replaceWith(placeholder);
            }, { once: true });
            coverWrap.append(image);
        } else {
            coverWrap.append(makeCoverPlaceholder(book));
        }

        const info = makeElement("div", "book-info");
        info.append(makeElement("p", "book-author", `By ${book.author}`));
        const title = makeElement("button", "book-title book-title-button", book.title);
        title.type = "button";
        title.addEventListener("click", () => showBookDetails(book));
        info.append(title);
        info.append(makeElement("p", "book-description", book.description || "A new read to add to your shelf."));
        const buy = makeElement("div", "book-buy");
        buy.append(makeElement("span", "book-price", formatPrice(book.price)));
        const actions = makeElement("div", "book-actions");
        const detailsButton = makeElement("button", "details-button", "Details");
        detailsButton.type = "button";
        detailsButton.setAttribute("aria-label", `View full details for ${book.title}`);
        detailsButton.addEventListener("click", () => showBookDetails(book));
        actions.append(detailsButton);
        const addButton = makeElement("button", "add-button", book.stock > 0 ? "Add to bag +" : "Unavailable");
        addButton.type = "button";
        addButton.disabled = book.stock < 1;
        addButton.addEventListener("click", () => addToCart(book));
        actions.append(addButton);
        buy.append(actions);
        info.append(buy);
        card.append(coverWrap, info);
        bookGrid.append(card);
    });
}

function showBookDetails(book) {
    bookDetailContent.replaceChildren();
    const cover = book.cover
        ? makeElement("img", "detail-cover")
        : makeCoverPlaceholder(book);
    if (book.cover) {
        cover.src = book.cover;
        cover.alt = `Cover of ${book.title}`;
        cover.referrerPolicy = "no-referrer";
        cover.addEventListener("error", () => cover.replaceWith(makeCoverPlaceholder(book)), { once: true });
    } else {
        cover.classList.add("detail-cover-placeholder");
    }

    const details = makeElement("div", "detail-copy");
    details.append(makeElement("p", "eyebrow", book.category || "General"));
    const title = makeElement("h2", "", book.title);
    title.id = "detail-title";
    details.append(title);
    details.append(makeElement("p", "detail-author", `By ${book.author}`));
    details.append(makeElement("p", "detail-description", book.description || "A new read to add to your shelf."));
    details.append(makeElement("p", "detail-stock", book.stock > 0 ? `${book.stock} copies available` : "Currently out of stock"));

    const footer = makeElement("div", "detail-footer");
    footer.append(makeElement("strong", "detail-price", formatPrice(book.price)));
    const addButton = makeElement("button", "add-button", book.stock > 0 ? "Add to bag" : "Unavailable");
    addButton.type = "button";
    addButton.disabled = book.stock < 1;
    addButton.addEventListener("click", () => {
        addToCart(book);
        bookDialog.close();
    });
    footer.append(addButton);
    details.append(footer);
    bookDetailContent.append(cover, details);
    bookDialog.showModal();
}

function makeCoverPlaceholder(book) {
    const palette = ["#536352", "#a36349", "#596078", "#8a7154", "#446879"];
    const index = [...book.title].reduce((sum, character) => sum + character.charCodeAt(0), 0) % palette.length;
    const placeholder = makeElement("div", "cover-placeholder");
    placeholder.style.setProperty("--cover-color", palette[index]);
    placeholder.append(makeElement("span", "", book.title));
    placeholder.append(makeElement("small", "", book.author));
    return placeholder;
}

async function loadBooks() {
    statusMessage.textContent = "";
    try {
        const response = await fetch("/api/books?limit=100");
        const payload = await response.json();
        if (!response.ok || !payload.success) throw new Error(payload.message || "Unable to load books.");
        books = payload.data;
        booksLoaded = true;
        renderBooks();
        renderCart();
    } catch (error) {
        statusMessage.textContent = `${error.message} Check the database connection and refresh.`;
        books = [];
        booksLoaded = false;
        renderBooks();
    }
}

function addToCart(book) {
    const item = cart.find((entry) => entry.id === book._id);
    if (item) item.quantity = Math.min(item.quantity + 1, book.stock);
    else cart.push({ id: book._id, quantity: 1 });
    const saved = saveCart();
    statusMessage.textContent = saved
        ? `${book.title} added to your bag.`
        : `${book.title} added for this session, but your browser could not save the bag between visits.`;
    window.setTimeout(() => { statusMessage.textContent = ""; }, 2500);
}

function renderCart() {
    bagItems.replaceChildren();
    if (booksLoaded) {
        cart = cart.filter((item) => books.some((book) => book._id === item.id));
    }
    bagCount.textContent = String(cart.reduce((total, item) => total + item.quantity, 0));
    let subtotal = 0;

    cart.forEach((item) => {
        const book = books.find((entry) => entry._id === item.id);
        if (!book) return;
        subtotal += book.price * item.quantity;
        const row = makeElement("div", "bag-row");
        if (book.cover) {
            const thumb = makeElement("img", "bag-thumb");
            thumb.src = book.cover;
            thumb.alt = "";
            thumb.referrerPolicy = "no-referrer";
            thumb.addEventListener("error", () => thumb.replaceWith(makeElement("div", "bag-thumb bag-thumb-placeholder", "B")), { once: true });
            row.append(thumb);
        } else {
            row.append(makeElement("div", "bag-thumb bag-thumb-placeholder", "B"));
        }
        const details = makeElement("div");
        details.append(makeElement("p", "bag-row-title", book.title));
        details.append(makeElement("p", "bag-row-meta", `${item.quantity} × ${formatPrice(book.price)}`));
        row.append(details);
        const remove = makeElement("button", "remove-item", "Remove");
        remove.type = "button";
        remove.addEventListener("click", () => {
            cart = cart.filter((entry) => entry.id !== item.id);
            saveCart();
        });
        row.append(remove);
        bagItems.append(row);
    });

    if (cart.length === 0) bagItems.append(makeElement("p", "bag-empty", "Your bag is waiting for a good story."));
    else if (!booksLoaded) bagItems.append(makeElement("p", "bag-empty", "Your saved bag will appear when the collection is available."));
    bagSubtotal.textContent = formatPrice(subtotal);
}

function setAccountMode(isRegistering) {
    registerMode = isRegistering;
    nameField.classList.toggle("hidden", !registerMode);
    nameField.querySelector("input").required = registerMode;
    usernameField.querySelector("input").placeholder = registerMode ? "Choose a username" : "Username or email";
    usernameField.querySelector("input").minLength = registerMode ? 3 : 0;
    usernameField.querySelector("input").required = true;
    emailField.classList.toggle("hidden", !registerMode);
    emailField.querySelector("input").required = registerMode;
    accountTitle.textContent = registerMode ? "Join the BookStore" : "Welcome back";
    accountSubtitle.textContent = registerMode
        ? "Create an account to keep your reading life close."
        : "Sign in with your username. Existing accounts can still use their email.";
    accountSubmit.textContent = registerMode ? "Create account" : "Sign in";
    accountModeButton.textContent = registerMode ? "Already have an account? Sign in" : "No account yet? Sign up";
    accountForm.elements.password.autocomplete = registerMode ? "new-password" : "current-password";
    accountMessage.textContent = "";
}

async function submitAccount(event) {
    event.preventDefault();
    accountMessage.textContent = "";
    accountSubmit.disabled = true;
    const formData = new FormData(accountForm);
    const body = { password: formData.get("password") };
    if (registerMode) {
        body.name = formData.get("name");
        body.username = formData.get("username");
        body.email = formData.get("email");
    } else {
        body.username = formData.get("username");
    }

    try {
        const response = await fetch(`/api/users/${registerMode ? "register" : "login"}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        const payload = await response.json();
        if (!response.ok || !payload.success) throw new Error(payload.message || "Unable to sign in.");
        sessionStorage.setItem("bookstore-token", payload.data.token);
        currentUser = payload.data.user;
        accountDialog.close();
        accountForm.reset();
        updateAccountButton();
    } catch (error) {
        accountMessage.textContent = error.message;
    } finally {
        accountSubmit.disabled = false;
    }
}

function updateAccountButton() {
    accountToggle.textContent = currentUser ? `Hi, ${currentUser.name}` : "Sign in";
}

async function loadProfile() {
    const token = sessionStorage.getItem("bookstore-token");
    if (!token) return;
    try {
        const response = await fetch("/api/users/me", { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) throw new Error("Session expired");
        const payload = await response.json();
        currentUser = payload.data;
        updateAccountButton();
    } catch (_error) {
        sessionStorage.removeItem("bookstore-token");
        currentUser = null;
        updateAccountButton();
    }
}

searchInput.addEventListener("input", renderBooks);
sortSelect.addEventListener("change", renderBooks);
document.querySelector("#account-toggle").addEventListener("click", () => {
    if (!currentUser) {
        accountDialog.showModal();
        return;
    }
    if (window.confirm(`Sign out, ${currentUser.name}?`)) {
        sessionStorage.removeItem("bookstore-token");
        currentUser = null;
        updateAccountButton();
    }
});
document.querySelector("#account-form").addEventListener("submit", submitAccount);
accountModeButton.addEventListener("click", () => setAccountMode(!registerMode));
document.querySelector("#bag-toggle").addEventListener("click", () => {
    bagDialog.showModal();
    document.querySelector("#bag-toggle").setAttribute("aria-expanded", "true");
});
bagDialog.addEventListener("close", () => document.querySelector("#bag-toggle").setAttribute("aria-expanded", "false"));
document.querySelector("#newsletter-form").addEventListener("submit", (event) => {
    event.preventDefault();
    document.querySelector("#newsletter-message").textContent = "Thanks for your interest! Newsletter sign-up is coming soon.";
    event.currentTarget.reset();
});

setAccountMode(false);
renderCart();
loadBooks();
loadProfile();
