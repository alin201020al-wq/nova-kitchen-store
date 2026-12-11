const $ = s => document.querySelector(s);
const money = n => `${Number(n).toLocaleString("ar-SA")} ر.س`;

const config = window.NOVA_CONFIG;
const supabaseClient = window.supabase?.createClient(
  config?.SUPABASE_URL,
  config?.SUPABASE_PUBLISHABLE_KEY
);

let products = [];
let cart = [];

const productImageStyle = document.createElement("style");
productImageStyle.textContent = `
  .product-visual {
    height: 150px !important;
    width: 100%;
    position: relative;
    overflow: hidden;
    display: grid;
    place-items: center;
  }

  .product-visual .product-image {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    object-position: center;
    padding: 8px;
    display: block;
    z-index: 1;
  }

  .product-visual span {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 2;
  }

  @media(max-width:420px) {
    .product-visual {
      height: 112px !important;
    }
  }
`;
document.head.appendChild(productImageStyle);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.classList.add("show");
  setTimeout(() => element.classList.remove("show"), 2500);
}

function productIcon(category) {
  const icons = {
    "أثاث المجالس": "🛋️",
    "المفروشات": "🧵",
    "القهوة والضيافة": "☕",
    "المباخر والعطور": "🪔",
    "إكسسوارات المجلس": "✨"
  };
  return icons[category] || "🏡";
}

function renderProducts() {
  const list = products;

  if (!list.length) {
    $("#productGrid").innerHTML =
      '<p class="empty">لا توجد منتجات في هذا القسم حالياً.</p>';
    return;
  }

  $("#productGrid").innerHTML = list.map(p => `
    <article class="product-card">
      <div class="product-visual">
        ${p.image_url
          ? `<img class="product-image" src="${escapeHTML(p.image_url)}" alt="${escapeHTML(p.name)}" loading="lazy">`
          : productIcon(p.category)}
      </div>

      <h3>${escapeHTML(p.name)}</h3>
      <p>${escapeHTML(p.description || "")}</p>
      ${p.id === "c4638fe6-2aa9-422f-b0e4-63e2ab218be5" ? `
        <label class="variant-picker">
          <span>اختر اللون</span>
          <select class="product-variant" aria-label="اختر لون اللوحة">
            <option value="">اختر اللون</option>
            <option value="اللون 1">اللون 1</option>
            <option value="اللون 2">اللون 2</option>
            <option value="اللون 3">اللون 3</option>
            <option value="اللون 4">اللون 4</option>
            <option value="اللون 5">اللون 5</option>
          </select>
        </label>
      ` : ""}

      <div class="product-bottom">
        <strong class="price">${money(p.price)}</strong>
        <button class="add-button" data-add="${escapeHTML(p.id)}">
          أضف للسلة +
        </button>
      </div>
    </article>
  `).join("");
}

async function loadProducts() {
  if (!supabaseClient) {
    $("#productGrid").innerHTML =
      '<p class="empty">تعذر الاتصال بإعدادات المتجر. تحقق من ملف config.js.</p>';
    return;
  }

  $("#productGrid").innerHTML =
    '<p class="empty">جاري تحميل المنتجات...</p>';

  const { data, error } = await supabaseClient
    .from("products")
    .select("id,name,category,price,image_url,description")
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  if (error) {
    console.error(error);
    $("#productGrid").innerHTML =
      '<p class="empty">تعذر تحميل المنتجات. حاول تحديث الصفحة.</p>';
    return;
  }

  // Keep coffee/hospitality, incense, and perfume categories off the public storefront.
  const excludedCategory = /قهوة|ضيافة|بخور|مباخر|عطور/;
  products = (data || [])
    .filter(p => !excludedCategory.test(String(p.category || "")))
    .map(p => ({
      ...p,
      price: Number(p.price)
    }));

  renderProducts();
}

function animateProductToCart(button) {
  const cartTarget = $("#openCart");
  const cartIcon = cartTarget?.querySelector(".cart-icon-wrap");
  const productCard = button.closest(".product-card");
  const productVisual = productCard?.querySelector(".product-visual");
  if (!cartTarget || !cartIcon || !productVisual) return;

  const from = productVisual.getBoundingClientRect();
  const to = cartIcon.getBoundingClientRect();
  if (!from.width || !from.height || !to.width || !to.height) return;

  // Fly a visual copy, leaving the product card itself in place.
  const flyingProduct = productVisual.cloneNode(true);
  flyingProduct.querySelector("span")?.remove();
  Object.assign(flyingProduct.style, {
    position: "fixed",
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
    margin: "0",
    zIndex: "9999",
    pointerEvents: "none",
    overflow: "hidden",
    borderRadius: "12px",
    transformOrigin: "center center",
    boxShadow: "0 12px 32px rgba(25,30,20,.20)",
    willChange: "transform, opacity"
  });
  document.body.appendChild(flyingProduct);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);

  const motion = flyingProduct.animate([
    { transform: "translate3d(0,0,0) scale(1) rotate(0deg)", opacity: 1, offset: 0 },
    { transform: `translate3d(${dx * .58}px,${dy * .58 - 42}px,0) scale(.62) rotate(4deg)`, opacity: .92, offset: .62 },
    { transform: `translate3d(${dx}px,${dy}px,0) scale(.12) rotate(8deg)`, opacity: .08, offset: 1 }
  ], {
    duration: 820,
    easing: "cubic-bezier(.22,.72,.25,1)",
    fill: "forwards"
  });

  motion.onfinish = () => flyingProduct.remove();
  motion.oncancel = () => flyingProduct.remove();

  cartIcon.classList.remove("cart-confirm");
  const count = $("#cartCount");
  count?.classList.remove("count-pop");
  void cartIcon.offsetWidth;
  cartIcon.classList.add("cart-confirm");
  count?.classList.add("count-pop");
  window.setTimeout(() => cartIcon.classList.remove("cart-confirm"), 620);
  window.setTimeout(() => count?.classList.remove("count-pop"), 480);
}
function renderCart() {
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  const total = cart.reduce(
    (sum, item) => sum + item.price * item.qty, 0
  );

  $("#cartCount").textContent = count;
  $("#cartTotal").textContent = money(total);

  $("#cartItems").innerHTML = cart.length
    ? cart.map(item => `
      <div class="cart-row">
        <div class="cart-item-info">
          <div class="cart-item-thumb">
            ${item.image_url
              ? `<img src="${escapeHTML(item.image_url)}" alt="${escapeHTML(item.name)}" loading="lazy">`
              : productIcon(item.category)}
          </div>
          <div class="cart-item-copy">
            <strong>${escapeHTML(item.name)}</strong>
            <small>${item.variant ? escapeHTML(item.variant) + " · " : ""}${money(item.price)} للقطعة</small>
          </div>
        </div>
        <div class="qty">
          <button data-dec="${escapeHTML(item.cartKey || item.id)}">−</button>
          <b>${item.qty}</b>
          <button data-inc="${escapeHTML(item.cartKey || item.id)}">+</button>
        </div>
      </div>
    `).join("")
    : '<p class="empty">سلتك فارغة حالياً.</p>';
}

function showCart() {
  $("#cartDrawer").classList.add("open");
  $("#backdrop").classList.add("show");
}

function hideCart() {
  $("#cartDrawer").classList.remove("open");
  $("#backdrop").classList.remove("show");
}

$("#productGrid").addEventListener("click", event => {
  const button = event.target.closest("[data-add]");
  if (!button) return;

  const product = products.find(p => p.id === button.dataset.add);
  if (!product) return;

  animateProductToCart(button);

  const needsVariant = product.id === "c4638fe6-2aa9-422f-b0e4-63e2ab218be5";
  const variant = needsVariant
    ? button.closest(".product-card")?.querySelector(".product-variant")?.value
    : "";
  if (needsVariant && !variant) {
    toast("اختر لون اللوحة أولاً");
    return;
  }

  const cartKey = variant ? `${product.id}::${variant}` : product.id;
  const oldItem = cart.find(item => item.cartKey === cartKey);

  if (oldItem) {
    oldItem.qty++;
  } else {
    cart.push({ ...product, variant, cartKey, qty: 1 });
  }

  renderCart();
  toast("تمت إضافة المنتج إلى السلة");
});


$("#cartItems").addEventListener("click", event => {
  const inc = event.target.closest("[data-inc]");
  const dec = event.target.closest("[data-dec]");

  if (inc) {
    const item = cart.find(p => (p.cartKey || p.id) === inc.dataset.inc);
    if (item) item.qty++;
  }

  if (dec) {
    const item = cart.find(p => (p.cartKey || p.id) === dec.dataset.dec);
    if (item) {
      item.qty--;
      if (item.qty <= 0) {
        cart = cart.filter(p => (p.cartKey || p.id) !== (item.cartKey || item.id));
      }
    }
  }

  renderCart();
});

$("#openCart").onclick = showCart;
$("#closeCart").onclick = hideCart;
$("#backdrop").onclick = hideCart;

$("#checkoutButton").onclick = () => {
  if (!cart.length) {
    toast("أضف منتجاً إلى السلة أولاً");
    return;
  }

  hideCart();
  $("#checkoutDialog").showModal();
};

$("#checkoutDialog").addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;

  const label = (
    button.getAttribute("aria-label") || button.textContent
  ).trim().toLowerCase();

  if (["x", "×", "✕", "إغلاق", "close"].includes(label)) {
    $("#checkoutDialog").close();
  }
});

$("#checkoutForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!supabaseClient) {
    toast("تعذر الاتصال بقاعدة البيانات");
    return;
  }

  if (!cart.length) {
    toast("السلة فارغة");
    return;
  }

  const form = event.target;
  const submitButton = form.querySelector('[type="submit"]');
  const originalText = submitButton.textContent;
  const message = $("#checkoutMessage");
  if (message) message.textContent = "";
  const data = new FormData(form);

  const orderItems = cart.map(item => ({
    product_id: item.id,
    name: item.name,
    variant: item.variant || null,
    price: Number(item.price),
    quantity: item.qty
  }));

  const orderTotal = orderItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const order = {
    customer_name: String(data.get("name") || "").trim(),
    customer_phone: String(data.get("phone") || "").trim(),
    city: String(data.get("city") || "").trim(),
    address: String(data.get("address") || "").trim(),
    notes: String(data.get("notes") || "").trim() || null,
    items: orderItems,
    total_amount: orderTotal,
    status: "new"
  };

  submitButton.disabled = true;
  submitButton.textContent = "جاري إرسال الطلب...";

  try {
    const { error } = await supabaseClient
      .from("orders")
      .insert(order);

    if (error) throw error;

    $("#checkoutDialog").close();
    form.reset();
    cart = [];
    renderCart();

    toast("تم إرسال طلبك بنجاح، شكراً لك!");

  } catch (error) {
    console.error("Order error:", error);
    const detail = error?.message ? String(error.message) : "خطأ غير معروف";
    if (message) message.textContent = "تعذر إرسال الطلب: " + detail;
    toast("لم يتم إرسال الطلب. راجع الرسالة داخل النافذة.");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = originalText;
  }
});

$("#year").textContent = new Date().getFullYear();

renderCart();
loadProducts();
