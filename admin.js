const config = window.NOVA_CONFIG;

const supabaseClient = window.supabase.createClient(
  config.SUPABASE_URL,
  config.SUPABASE_PUBLISHABLE_KEY
);

const $ = selector => document.querySelector(selector);
const BUCKET = "products-images";
const MAX_IMAGE_SIZE = 20 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const loginForm = $("#loginForm");
const loginMessage = $("#loginMessage");
const dashboard = $("#dashboard");
const adminContent = $("#adminContent");

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showMessage(message, isError = true) {
  loginMessage.textContent = message;
  loginMessage.style.color = isError ? "#b42318" : "#16803c";
}

function formatDate(value) {
  return new Date(value).toLocaleString("ar-SA-u-ca-gregory");
}

/* =========================
   لوحة التحكم والأقسام
========================= */

function renderDashboard() {
  adminContent.innerHTML = `
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin:20px 0;">
      <button type="button" id="showProducts">المنتجات</button>
      <button type="button" id="showManageProducts">إدارة المنتجات</button>
      <button type="button" id="showOrders">طلبات العملاء</button>
      <button type="button" id="showReviews">تسجيلات العملاء</button>
    </div>
    <div id="sectionContent"></div>
  `;

  $("#showProducts").addEventListener("click", () => showSection("products"));
  $("#showManageProducts").addEventListener("click", () => showSection("manage"));
  $("#showOrders").addEventListener("click", () => showSection("orders"));
  $("#showReviews").addEventListener("click", () => showSection("reviews"));

  showSection("products");
}

function showSection(section) {
  const buttons = {
    products: $("#showProducts"),
    manage: $("#showManageProducts"),
    orders: $("#showOrders"),
    reviews: $("#showReviews")
  };

  Object.entries(buttons).forEach(([key, button]) => {
    button.style.background = key === section ? "#16803c" : "#777";
  });

  if (section === "products") {
    renderProductsSection();
  } else if (section === "manage") {
    renderAddProductSection();
  } else if (section === "orders") {
    renderOrdersSection();
  } else {
    renderCustomerVoiceSection();
  }
}

/* =========================
   قسم المنتجات: عرض وتعديل وحذف
========================= */

function renderProductsSection() {
  $("#sectionContent").innerHTML = `
    <section style="margin:20px 0;">
      <h2>المنتجات</h2>
      <div id="productsList">جاري تحميل المنتجات...</div>
    </section>
  `;

  loadProducts();
}

async function loadProducts() {
  const container = $("#productsList");
  if (!container) return;

  const { data, error } = await supabaseClient
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    container.innerHTML = "<p>تعذر تحميل المنتجات.</p>";
    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = "<p>لا توجد منتجات حالياً.</p>";
    return;
  }

  container.innerHTML = data.map(product => `
    <article style="border:1px solid #ddd;border-radius:12px;padding:14px;margin:12px 0;">
      ${product.image_url ? `
        <img
          src="${escapeHTML(product.image_url)}"
          alt="${escapeHTML(product.name)}"
          style="width:110px;height:110px;object-fit:cover;border-radius:10px;"
        >
      ` : ""}
      <h3>${escapeHTML(product.name)}</h3>
      <p>القسم: ${escapeHTML(product.category)}</p>
      <p>السعر: ${Number(product.price).toLocaleString("ar-SA")} ر.س</p>
      <p>الحالة: <strong>${product.is_active ? "ظاهر في المتجر" : "مخفي"}</strong></p>

      <button
        type="button"
        data-toggle-active="${escapeHTML(product.id)}"
        style="background:${product.is_active ? "#777" : "#16803c"};"
      >
        ${product.is_active ? "إخفاء المنتج" : "إظهار المنتج في المتجر"}
      </button>

      <button type="button" data-edit-product="${escapeHTML(product.id)}">
        تعديل
      </button>

      <button
        type="button"
        data-delete-product="${escapeHTML(product.id)}"
        style="background:#b42318;"
      >
        حذف
      </button>
    </article>
  `).join("");

  container.dataset.products = JSON.stringify(data);
}

/* =========================
   قسم إدارة المنتجات: إضافة فقط
========================= */

function renderAddProductSection() {
  $("#sectionContent").innerHTML = `
    <section style="margin:20px 0;padding:18px;border:1px solid #ddd;border-radius:14px;">
      <h2>إضافة منتج جديد</h2>

      <form id="productForm">
        <label>اسم المنتج</label>
        <input id="productName" required placeholder="اسم المنتج">

        <label>القسم</label>
        <input id="productCategory" required placeholder="مثال: الطبخ">

        <label>السعر بالريال</label>
        <input id="productPrice" type="number" min="0" step="0.01" required>

        <label>صورة المنتج</label>
        <input
          id="productFile"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          style="display:block;width:100%;margin:10px 0;"
        >

        <p id="imageMessage" style="color:#666;">
          اختر صورة بحجم لا يتجاوز 20 ميجابايت.
        </p>

        <img
          id="imagePreview"
          alt="معاينة صورة المنتج"
          style="display:none;width:150px;height:150px;object-fit:cover;border-radius:12px;margin:10px 0;"
        >

        <label>رابط صورة بديل (اختياري)</label>
        <input id="productImage" type="url" placeholder="https://...">

        <label>وصف المنتج</label>
        <input id="productDescription" placeholder="وصف مختصر">

        <label style="display:flex;gap:8px;align-items:center;margin:10px 0;">
          <input id="productActive" type="checkbox" checked style="width:auto;margin:0;">
          عرض المنتج في المتجر
        </label>

        <button type="submit" id="productSubmit">إضافة المنتج</button>

        <p id="productMessage"></p>
      </form>
    </section>
  `;
}

/* =========================
   قسم طلبات العملاء
========================= */

function renderOrdersSection() {
  $("#sectionContent").innerHTML = `
    <section style="margin:20px 0;">
      <h2>طلبات العملاء</h2>
      <div id="ordersList">جاري تحميل الطلبات...</div>
    </section>
  `;

  loadOrders();
}


/* =========================
   مراجعة التسجيلات الصوتية
========================= */
function renderCustomerVoiceSection() {
  $("#sectionContent").innerHTML = '<section style="margin:20px 0;"><h2>تسجيلات العملاء بانتظار المراجعة</h2><p>استمع للتسجيل، ثم اعتمده ليظهر في المتجر أو احذفه.</p><div id="voiceReviewsList">جاري تحميل التسجيلات...</div></section>';
  loadCustomerVoiceReviews();
}
async function loadCustomerVoiceReviews() {
  const box = $("#voiceReviewsList");
  const { data, error } = await supabaseClient.from("customer_reviews")
    .select("id,customer_name,rating,review_text,audio_path,created_at")
    .eq("is_approved", false).not("audio_path", "is", null)
    .order("created_at", { ascending: false });
  if (error) { box.textContent = "تعذر تحميل التسجيلات."; console.error(error); return; }
  if (!data?.length) { box.innerHTML = "<p>لا توجد تسجيلات معلّقة حالياً.</p>"; return; }
  box.innerHTML = data.map(r => {
    const url = supabaseClient.storage.from("customer-voice-reviews").getPublicUrl(r.audio_path).data.publicUrl;
    return `<article style="border:1px solid #ddd;border-radius:12px;padding:16px;margin:12px 0;">
      <strong>${escapeHTML(r.customer_name)}</strong>
      <small style="display:block;color:#777;margin-top:6px;">${formatDate(r.created_at)} · التقييم ${Number(r.rating)}/5</small>
      ${r.review_text ? `<p>${escapeHTML(r.review_text)}</p>` : ""}
      <audio controls preload="none" src="${escapeHTML(url)}" style="width:100%;margin:12px 0;"></audio>
      <button type="button" data-approve-review="${escapeHTML(r.id)}" style="background:#16803c;">اعتماد وإظهار للعملاء</button>
      <button type="button" data-delete-review="${escapeHTML(r.id)}" style="background:#b42318;">حذف التسجيل</button>
    </article>`;
  }).join("");
}

/* =========================
   رفع صور المنتجات
========================= */

async function uploadProductImage(file) {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error("اختر صورة بصيغة JPG أو PNG أو WEBP.");
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("حجم الصورة أكبر من 20 ميجابايت.");
  }

  const extension = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
  }[file.type];

  const filePath = `${crypto.randomUUID()}.${extension}`;

  const { error } = await supabaseClient.storage
    .from(BUCKET)
    .upload(filePath, file, {
      contentType: file.type,
      upsert: false
    });

  if (error) {
    console.error(error);
    throw new Error("تعذر رفع الصورة. تحقق من صلاحيات التخزين.");
  }

  const { data } = supabaseClient.storage
    .from(BUCKET)
    .getPublicUrl(filePath);

  return data.publicUrl;
}

/* =========================
   تحميل طلبات العملاء
========================= */

async function loadOrders() {
  const container = $("#ordersList");
  if (!container) return;

  const { data, error } = await supabaseClient
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    container.innerHTML = "<p>تعذر تحميل الطلبات.</p>";
    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = "<p>لا توجد طلبات حالياً.</p>";
    return;
  }

  container.innerHTML = data.map(order => `
    <article style="border:1px solid #ddd;border-radius:12px;padding:16px;margin:14px 0;">
      <h3>طلب رقم #${escapeHTML(order.order_number)}</h3>
      <p><strong>العميل:</strong> ${escapeHTML(order.customer_name)}</p>
      <p><strong>الجوال:</strong> ${escapeHTML(order.customer_phone)}</p>
      <p><strong>المدينة:</strong> ${escapeHTML(order.city)}</p>
      <p><strong>العنوان:</strong> ${escapeHTML(order.address)}</p>
      <p><strong>الملاحظات:</strong> ${escapeHTML(order.notes || "لا توجد")}</p>
      <p><strong>الإجمالي:</strong> ${Number(order.total_amount || 0).toLocaleString("ar-SA")} ر.س</p>
      <p><strong>التاريخ:</strong> ${formatDate(order.created_at)}</p>

      <h4>المنتجات</h4>

      ${(Array.isArray(order.items) ? order.items : []).map(item => `
        <p>${escapeHTML(item.name || "منتج")} × ${escapeHTML(item.quantity)}${Number.isFinite(Number(item.price)) ? " | " + Number(item.price).toLocaleString("ar-SA") + " ر.س للقطعة | الإجمالي: " + (Number(item.price) * Number(item.quantity)).toLocaleString("ar-SA") + " ر.س" : ""}</p>
      `).join("")}

      <label>حالة الطلب</label>

      <select
        data-status="${escapeHTML(order.id)}"
        style="display:block;width:100%;padding:12px;margin:8px 0;"
      >
        ${["new", "processing", "shipped", "completed", "cancelled"].map(status => `
          <option value="${status}" ${order.status === status ? "selected" : ""}>
            ${({
              new: "جديد",
              processing: "قيد التجهيز",
              shipped: "تم الشحن",
              completed: "مكتمل",
              cancelled: "ملغي"
            })[status]}
          </option>
        `).join("")}
      </select>

      <button type="button" data-save-status="${escapeHTML(order.id)}">
        حفظ الحالة
      </button>

      <button
        type="button"
        data-delete-order="${escapeHTML(order.id)}"
        style="background:#b42318;margin-top:10px;"
      >
        حذف الطلب
      </button>
    </article>
  `).join("");
}

/* =========================
   معاينة صورة المنتج
========================= */

adminContent.addEventListener("change", event => {
  if (event.target.id !== "productFile") return;

  const file = event.target.files[0];
  if (!file) return;

  const message = $("#imageMessage");
  const preview = $("#imagePreview");

  if (!ALLOWED_TYPES.includes(file.type)) {
    message.textContent = "اختر صورة JPG أو PNG أو WEBP.";
    event.target.value = "";
    preview.style.display = "none";
    return;
  }

  if (file.size > MAX_IMAGE_SIZE) {
    message.textContent = "حجم الصورة أكبر من 20 ميجابايت.";
    event.target.value = "";
    preview.style.display = "none";
    return;
  }

  preview.src = URL.createObjectURL(file);
  preview.style.display = "block";
  message.textContent = "تم اختيار الصورة، وستُرفع عند حفظ المنتج.";
});

/* =========================
   إضافة منتج جديد
========================= */

adminContent.addEventListener("submit", async event => {
  if (event.target.id !== "productForm") return;

  event.preventDefault();

  const button = $("#productSubmit");
  const selectedFile = $("#productFile").files[0];

  const product = {
    name: $("#productName").value.trim(),
    category: $("#productCategory").value.trim(),
    price: Number($("#productPrice").value),
    image_url: $("#productImage").value.trim() || null,
    description: $("#productDescription").value.trim() || null,
    is_active: $("#productActive").checked
  };

  if (
    !product.name ||
    !product.category ||
    !Number.isFinite(product.price) ||
    product.price < 0
  ) {
    $("#productMessage").textContent = "تحقق من اسم المنتج والقسم والسعر.";
    return;
  }

  button.disabled = true;

  try {
    if (selectedFile) {
      button.textContent = "جاري رفع الصورة...";
      product.image_url = await uploadProductImage(selectedFile);
    }

    button.textContent = "جاري حفظ المنتج...";

    const { error } = await supabaseClient
      .from("products")
      .insert(product);

    if (error) {
      console.error(error);
      throw new Error("تعذر حفظ المنتج. تحقق من الصلاحيات.");
    }

    $("#productMessage").textContent = "تمت إضافة المنتج بنجاح.";
    event.target.reset();
    $("#productActive").checked = true;
    $("#imagePreview").style.display = "none";
    $("#imagePreview").removeAttribute("src");
    $("#imageMessage").textContent = "اختر صورة بحجم لا يتجاوز 20 ميجابايت.";

  } catch (error) {
    console.error(error);
    $("#productMessage").textContent = error.message || "حدث خطأ أثناء الإضافة.";

  } finally {
    button.disabled = false;
    button.textContent = "إضافة المنتج";
  }
});

/* =========================
   تعديل وحذف المنتجات والطلبات
========================= */

adminContent.addEventListener("click", async event => {
  const toggleActiveButton = event.target.closest("[data-toggle-active]");
  const editButton = event.target.closest("[data-edit-product]");
  const deleteButton = event.target.closest("[data-delete-product]");

  if (toggleActiveButton) {
    const productId = toggleActiveButton.dataset.toggleActive;
    const products = JSON.parse($("#productsList").dataset.products || "[]");
    const product = products.find(item => String(item.id) === String(productId));

    if (!product) return;

    toggleActiveButton.disabled = true;
    toggleActiveButton.textContent = "جاري تحديث الحالة...";

    const { error } = await supabaseClient
      .from("products")
      .update({
        is_active: !product.is_active,
        updated_at: new Date().toISOString()
      })
      .eq("id", product.id);

    if (error) {
      console.error(error);
      alert("تعذر تحديث حالة المنتج.");
      toggleActiveButton.disabled = false;
      toggleActiveButton.textContent = product.is_active
        ? "إخفاء المنتج"
        : "إظهار المنتج في المتجر";
      return;
    }

    alert(product.is_active ? "تم إخفاء المنتج من المتجر." : "تم إظهار المنتج في المتجر.");
    await loadProducts();
    return;
  }
  const deleteOrderButton = event.target.closest("[data-delete-order]");
  const statusButton = event.target.closest("[data-save-status]");
  const approveReview = event.target.closest("[data-approve-review]");
  const deleteReview = event.target.closest("[data-delete-review]");

  if (approveReview) {
    approveReview.disabled = true;
    const { error } = await supabaseClient.from("customer_reviews").update({ is_approved: true }).eq("id", approveReview.dataset.approveReview);
    if (error) { alert("تعذر اعتماد التسجيل."); approveReview.disabled = false; return; }
    alert("تم اعتماد التسجيل وسيظهر في آراء العملاء."); await loadCustomerVoiceReviews(); return;
  }
  if (deleteReview) {
    if (!confirm("هل تريد حذف التسجيل نهائياً؟")) return;
    deleteReview.disabled = true;
    const { data: review, error: readError } = await supabaseClient.from("customer_reviews").select("audio_path").eq("id", deleteReview.dataset.deleteReview).single();
    if (readError) { alert("تعذر قراءة بيانات التسجيل."); deleteReview.disabled = false; return; }
    if (review.audio_path) {
      const { error: storageError } = await supabaseClient.storage.from("customer-voice-reviews").remove([review.audio_path]);
      if (storageError) { alert("تعذر حذف الملف الصوتي."); deleteReview.disabled = false; return; }
    }
    const { error } = await supabaseClient.from("customer_reviews").delete().eq("id", deleteReview.dataset.deleteReview);
    if (error) { alert("تعذر حذف سجل التقييم."); deleteReview.disabled = false; return; }
    alert("تم حذف التسجيل."); await loadCustomerVoiceReviews(); return;
  }

  if (editButton) {
    const products = JSON.parse($("#productsList").dataset.products || "[]");
    const product = products.find(item => item.id === editButton.dataset.editProduct);

    if (!product) return;

    const newName = prompt("اسم المنتج:", product.name);
    if (newName === null) return;

    const newCategory = prompt("القسم:", product.category);
    if (newCategory === null) return;

    const newPrice = prompt("السعر:", product.price);
    if (newPrice === null) return;

    if (!newName.trim() || !newCategory.trim() || !Number.isFinite(Number(newPrice)) || Number(newPrice) < 0) {
      alert("تحقق من البيانات المدخلة.");
      return;
    }

    const { error } = await supabaseClient
      .from("products")
      .update({
        name: newName.trim(),
        category: newCategory.trim(),
        price: Number(newPrice),
        updated_at: new Date().toISOString()
      })
      .eq("id", product.id);

    if (error) {
      console.error(error);
      alert("تعذر تعديل المنتج.");
      return;
    }

    alert("تم تعديل المنتج بنجاح.");
    await loadProducts();
    return;
  }

  if (deleteButton) {
    if (!confirm("هل أنت متأكد من حذف هذا المنتج؟")) return;

    const { error } = await supabaseClient
      .from("products")
      .delete()
      .eq("id", deleteButton.dataset.deleteProduct);

    if (error) {
      console.error(error);
      alert("تعذر حذف المنتج. تحقق من الصلاحيات.");
      return;
    }

    alert("تم حذف المنتج.");
    await loadProducts();
    return;
  }

  if (deleteOrderButton) {
    if (!confirm("هل أنت متأكد من حذف هذا الطلب نهائياً؟")) return;

    deleteOrderButton.disabled = true;
    deleteOrderButton.textContent = "جاري الحذف...";

    const { error } = await supabaseClient
      .from("orders")
      .delete()
      .eq("id", deleteOrderButton.dataset.deleteOrder);

    if (error) {
      console.error(error);
      alert("تعذر حذف الطلب. تحقق من الصلاحيات.");
      deleteOrderButton.disabled = false;
      deleteOrderButton.textContent = "حذف الطلب";
      return;
    }

    alert("تم حذف الطلب بنجاح.");
    await loadOrders();
    return;
  }

  if (statusButton) {
    const orderId = statusButton.dataset.saveStatus;
    const select = adminContent.querySelector(`[data-status="${orderId}"]`);

    statusButton.disabled = true;

    const { error } = await supabaseClient
      .from("orders")
      .update({ status: select.value })
      .eq("id", orderId);

    statusButton.disabled = false;

    if (error) {
      console.error(error);
      alert("تعذر تحديث حالة الطلب.");
    } else {
      alert("تم تحديث حالة الطلب بنجاح.");
    }
  }
});

/* =========================
   تسجيل الخروج
========================= */

$("#logoutButton").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();

  dashboard.classList.add("hidden");
  loginForm.classList.remove("hidden");
  loginForm.reset();
  adminContent.innerHTML = "";

  showMessage("تم تسجيل الخروج.", false);
});

/* =========================
   التحقق من المدير واستعادة الجلسة
========================= */

async function checkAdmin(user) {
  const { data, error } = await supabaseClient
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data) {
    await supabaseClient.auth.signOut();
    showMessage("هذا الحساب غير مصرح له بدخول لوحة التحكم.");
    return false;
  }

  loginForm.classList.add("hidden");
  dashboard.classList.remove("hidden");
  renderDashboard();

  return true;
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  const button = loginForm.querySelector('[type="submit"]');
  button.disabled = true;
  button.textContent = "جاري تسجيل الدخول...";

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: $("#email").value.trim(),
    password: $("#password").value
  });

  button.disabled = false;
  button.textContent = "تسجيل الدخول";

  if (error) {
    showMessage("تعذر تسجيل الدخول. تحقق من بيانات الدخول.");
    return;
  }

  await checkAdmin(data.user);
});

async function restoreSession() {
  const { data } = await supabaseClient.auth.getSession();

  if (data.session?.user) {
    await checkAdmin(data.session.user);
  }
}

restoreSession();
