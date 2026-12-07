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
    height: 190px !important;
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
    object-fit: cover;
    object-position: center;
    padding: 0;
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
      height: 145px !important;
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
    "الإضاءة": "🔦",
    "الأثاث": "🏕️",
    "القهوة والضيافة": "☕",
    "الحقائب والتنظيم": "🎒",
    "أدوات الرحلات": "🧭"
  };
  return icons[category] || "🏕️";
}

function renderProducts(category = "الكل") {
  const list = category === "الكل"
    ? products
    : products.filter(p => p.category === category);

  if (!list.length) {
    $("#productGrid").innerHTML =
      '<p class="empty">لا توجد منتجات في هذا القسم حالياً.</p>';
    return;
  }

  $("#productGrid").innerHTML = list.map(p => `
    <article class="product-card">
      <div class="product-visual">
        <span>${escapeHTML(p.category)}</span>
        ${p.image_url
          ? `<img class="product-image" src="${escapeHTML(p.image_url)}" alt="${escapeHTML(p.name)}" loading="lazy">`
          : productIcon(p.category)}
      </div>

      <h3>${escapeHTML(p.name)}</h3>
      <p>${escapeHTML(p.description || "")}</p>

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

  products = (data || []).map(p => ({
    ...p,
    price: Number(p.price)
  }));

  renderProducts();
}

function animateProductToCart(button) {
  const cartTarget = $("#openCart");
  const source = button.closest(".product-card")?.querySelector(".product-image")
    || button.closest(".product-card")?.querySelector(".product-visual");
  if (!source || !cartTarget || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const from = source.getBoundingClientRect();
  const to = cartTarget.getBoundingClientRect();
  const flyer = source.cloneNode(true);
  flyer.removeAttribute("id");
  flyer.setAttribute("aria-hidden", "true");
  Object.assign(flyer.style, {
    position: "fixed", left: from.left + "px", top: from.top + "px",
    width: from.width + "px", height: from.height + "px", margin: "0",
    zIndex: "9999", pointerEvents: "none", objectFit: "cover",
    borderRadius: "12px", boxShadow: "0 14px 35px rgba(0,0,0,.24)",
    transformOrigin: "center center", willChange: "transform, opacity, filter"
  });
  document.body.appendChild(flyer);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const animation = flyer.animate([
    { transform: "translate(0,0) rotate(0deg) scale(1)", opacity: 1, filter: "blur(0px)" },
    { transform: `translate(${dx * .2 - dy * .035}px,${dy * .16 + dx * .035}px) rotate(4deg) scale(.92)`, opacity: 1, offset: .2 },
    { transform: `translate(${dx * .48 - dy * .06}px,${dy * .48 + dx * .06}px) rotate(-5deg) scale(.72)`, opacity: .98, offset: .5 },
    { transform: `translate(${dx * .78 - dy * .025}px,${dy * .82 + dx * .025}px) rotate(3deg) scale(.38)`, opacity: .88, filter: "blur(.4px)", offset: .8 },
    { transform: `translate(${dx}px,${dy}px) rotate(0deg) scale(.06)`, opacity: 0, filter: "blur(2px)", borderRadius: "50%" }
  ], {
    duration: 1850,
    easing: "cubic-bezier(.18,.62,.22,1)",
    fill: "forwards"
  });

  cartTarget.classList.remove("cart-attract", "cart-arrival");
  void cartTarget.offsetWidth;
  cartTarget.classList.add("cart-attract");
  window.setTimeout(() => {
    cartTarget.classList.remove("cart-attract");
    cartTarget.classList.add("cart-arrival");
  }, 1450);
  window.setTimeout(() => cartTarget.classList.remove("cart-arrival"), 2300);
  animation.onfinish = () => flyer.remove();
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
        <div>
          <strong>${escapeHTML(item.name)}</strong>
          <small>${money(item.price)} للقطعة</small>
        </div>
        <div class="qty">
          <button data-dec="${escapeHTML(item.id)}">−</button>
          <b>${item.qty}</b>
          <button data-inc="${escapeHTML(item.id)}">+</button>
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

  const oldItem = cart.find(item => item.id === product.id);

  if (oldItem) {
    oldItem.qty++;
  } else {
    cart.push({ ...product, qty: 1 });
  }

  renderCart();
  toast("تمت إضافة المنتج إلى السلة");
});

$("#filters").addEventListener("click", event => {
  const button = event.target.closest("[data-category]");
  if (!button) return;

  document.querySelectorAll(".filter").forEach(item =>
    item.classList.remove("active")
  );

  button.classList.add("active");
  renderProducts(button.dataset.category);
});

$("#cartItems").addEventListener("click", event => {
  const inc = event.target.closest("[data-inc]");
  const dec = event.target.closest("[data-dec]");

  if (inc) {
    const item = cart.find(p => p.id === inc.dataset.inc);
    if (item) item.qty++;
  }

  if (dec) {
    const item = cart.find(p => p.id === dec.dataset.dec);
    if (item) {
      item.qty--;
      if (item.qty <= 0) {
        cart = cart.filter(p => p.id !== item.id);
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
